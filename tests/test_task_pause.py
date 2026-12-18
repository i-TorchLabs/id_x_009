"""Exercise the runner and web actions without any gateway or application DB."""
import asyncio
import os
import unittest
from contextlib import asynccontextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from x_models.id_x_009.src.models.x_models import (
    Base, EvalResult, EvalSampleResult, EvalTask, Model,
)
from x_models.id_x_009.src.services.financebench import FinanceBenchSample
from x_models.id_x_009.src.services.llm_client import LLMProviderError
from x_models.id_x_009.src.views import x_views as views


class TaskPauseTests(unittest.IsolatedAsyncioTestCase):
    """Use one session per web action and another for the running task."""

    async def make_sessions(self):
        engine = create_engine("sqlite:///:memory:")
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)

        @asynccontextmanager
        async def sessions():
            # Use real ORM queries in separate sessions without a new async driver.
            with Session(engine, expire_on_commit=False) as db:
                yield SimpleNamespace(
                    add=db.add,
                    **{name: AsyncMock(wraps=getattr(db, name))
                       for name in ("execute", "scalar", "commit", "get", "delete")},
                )
        return sessions

    def install(self, p):
        self.addCleanup(p.stop)
        return p.start()

    async def asyncSetUp(self):
        self.maker = await self.make_sessions()
        self.uid = "pause-test"
        async with self.maker() as db:
            task = EvalTask(
                task_uid=self.uid, name="offline", status="Pending", dataset_ids="[1]",
                model=Model(name="fake", vendor="local", series="offline", api_key="fixture"),
            )
            db.add(task)
            await db.commit()
            self.tid = task.id

        self.install(patch.object(views, "get_session", return_value=self.maker))
        self.install(patch.object(views, "_PAUSE_POLL_SECONDS", 0.01))
        self.poll = asyncio.Event()
        # Observe an actual trip through the pause loop, avoiding timing guesses.
        sleep = asyncio.sleep

        async def observe_wait(delay):
            if delay == views._PAUSE_POLL_SECONDS:
                self.poll.set()
            await sleep(delay)

        self.install(patch.object(views, "asyncio", SimpleNamespace(sleep=observe_wait)))
        self.install(patch.dict(os.environ, {
            "ID009_EVAL_MODE": "real", "ID009_EVAL_FORMAT": "financebench",
            "ID009_EVAL_SAMPLE_MAX_RETRIES": "1",
            "ID009_EVAL_SAMPLE_RETRY_BACKOFF_SECONDS": "0",
        }))
        config = views.LLMConfig(base_url="https://fixture.invalid/v1", api_key="fixture", max_retries=2)
        self.install(patch.object(views, "_llm_config_for_model", return_value=config))
        self.samples = self.install(patch.object(views, "_load_task_dataset_samples"))
        self.samples.return_value = [
            views.EvalSample(str(i), "business", str(i), "42") for i in range(3)
        ]
        self.calls = []
        self.entered, self.release = asyncio.Event(), asyncio.Event()
        self.hold = 1
        self.failure = None
        self.client = self.install(patch.object(views, "OpenAICompatibleLLMClient"))
        self.client.return_value.__aenter__.return_value.chat = AsyncMock(side_effect=self.chat)
        self.runner = None

    async def chat(self, **kwargs):
        self.calls.append(kwargs["messages"][-1]["content"])
        if len(self.calls) == self.hold:
            self.entered.set()
            await self.release.wait()
            if self.failure:
                raise self.failure
        return SimpleNamespace(
            answer="42", requested_model="fake", returned_model="fake",
            response_id=str(len(self.calls)), finish_reason="stop", prompt_tokens=1,
            completion_tokens=1, total_tokens=2, latency_ms=1.0,
        )

    async def asyncTearDown(self):
        if self.runner is not None and not self.runner.done():
            self.runner.cancel()
            await asyncio.gather(self.runner, return_exceptions=True)

    async def state(self):
        async with self.maker() as db:
            row = await db.get(EvalTask, self.tid)
            return (row.status, row.progress) if row else None

    async def pause_in_flight(self):
        self.runner = asyncio.create_task(views._run_task(self.maker, self.tid))
        await asyncio.wait_for(self.entered.wait(), 3)
        self.assertEqual(self.client.call_args.args[0].max_retries, 0)
        paused = await asyncio.wait_for(views.view_pause_task(self.uid), 3)
        self.assertTrue(paused.success)
        frozen = await self.state()
        self.assertEqual(frozen[0], "Paused")
        self.release.set()
        await asyncio.wait_for(self.poll.wait(), 3)
        self.assertFalse(self.runner.done())
        self.assertEqual(await self.state(), frozen)
        self.assertEqual(len(self.calls), self.hold)
        async with self.maker() as db:
            self.assertIsNone(await db.scalar(select(EvalResult.id)))
            self.assertIsNone(await db.scalar(select(EvalSampleResult.id)))

    async def resume(self):
        with patch.object(views, "_start_runner") as start:
            action = await asyncio.wait_for(views.view_resume_task(self.uid), 3)
            self.assertTrue(action.success)
            start.assert_not_called()
        await asyncio.wait_for(self.runner, 8)

    async def assert_finished(self, count):
        self.assertEqual(await self.state(), ("Done", 100))
        async with self.maker() as db:
            ids = (await db.execute(select(EvalSampleResult.sample_id))).scalars().all()
            self.assertEqual(len(ids), count)
            self.assertEqual(len(set(ids)), count)
            self.assertEqual(len((await db.execute(select(EvalResult.id))).scalars().all()), 1)

    async def test_paused_run_keeps_place_and_ignores_duplicate_runner(self):
        self.hold = 2
        await self.pause_in_flight()
        await asyncio.wait_for(views._run_task(self.maker, self.tid), 2)
        self.assertEqual(self.calls, ["0", "1"])
        await self.resume()
        self.assertEqual(self.calls, ["0", "1", "2"])
        await self.assert_finished(3)

    async def test_retry_waits_for_resume(self):
        self.failure = LLMProviderError("connection error")
        await self.pause_in_flight()
        await self.resume()
        self.assertEqual(self.calls, ["0", "0", "1", "2"])
        await self.assert_finished(3)

    async def test_permanent_error_does_not_overwrite_pause(self):
        self.failure = LLMProviderError("HTTP 401")
        await self.pause_in_flight()
        await self.resume()
        self.assertEqual((await self.state())[0], "Failed")
        self.assertEqual(self.calls, ["0"])

    async def test_delete_during_pause_exits_without_more_requests(self):
        await self.pause_in_flight()
        self.assertTrue((await views.view_delete_task(self.uid)).success)
        await asyncio.wait_for(self.runner, 2)
        self.assertIsNone(await self.state())
        self.assertEqual(self.calls, ["0"])

    async def test_financebench_retry_waits_and_does_not_duplicate_results(self):
        self.samples.return_value = []
        self.failure = LLMProviderError("timeout")
        self.install(patch.object(views, "_load_financebench_eval_samples", return_value=[
            FinanceBenchSample("fb", "question", (), "42", 42, 0, "USD", "business"),
        ]))
        await self.pause_in_flight()
        await self.resume()
        self.assertEqual(self.calls, ["question", "question"])
        await self.assert_finished(1)

    async def test_pausing_after_last_callback_holds_report_write(self):
        async def pause_on_close(*args):
            action = await views.view_pause_task(self.uid)
            self.assertTrue(action.success)
            return False

        self.client.return_value.__aexit__.side_effect = pause_on_close
        self.release.set()
        self.runner = asyncio.create_task(views._run_task(self.maker, self.tid))
        await asyncio.wait_for(self.poll.wait(), 3)
        self.assertEqual(await self.state(), ("Paused", 99))
        async with self.maker() as db:
            self.assertIsNone(await db.scalar(select(EvalResult.id)))
        await self.resume()
        await self.assert_finished(3)

    async def test_duplicate_pending_dispatch_cannot_take_over_a_live_runner(self):
        self.runner = asyncio.create_task(views._run_task(self.maker, self.tid))
        await asyncio.wait_for(self.entered.wait(), 3)
        await asyncio.wait_for(views._run_task(self.maker, self.tid), 2)
        self.assertEqual(self.calls, ["0"])
        self.release.set()
        await asyncio.wait_for(self.runner, 3)
        await self.assert_finished(3)

    async def test_100_samples_pause_on_25th_request(self):
        self.samples.return_value = [
            views.EvalSample(str(i), "business", str(i), "42") for i in range(1, 101)
        ]
        self.hold = 25
        await self.pause_in_flight()
        self.assertEqual(await self.state(), ("Paused", 24))
        await self.resume()
        self.assertEqual(self.calls, [str(i) for i in range(1, 101)])
        await self.assert_finished(100)

    async def test_pause_on_final_sample_defers_completion(self):
        self.hold = 3
        await self.pause_in_flight()
        await self.resume()
        self.assertEqual(self.calls, ["0", "1", "2"])
        await self.assert_finished(3)
        self.assertFalse((await views.view_pause_task(self.uid)).success)
