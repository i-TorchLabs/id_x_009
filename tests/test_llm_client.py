import asyncio
import os
import unittest
from types import SimpleNamespace
from unittest import mock

from x_models.id_x_009.src.services.llm_client import (
    LLMConfig,
    LLMConfigurationError,
    LLMProviderError,
    OpenAICompatibleLLMClient,
)


class FakeCompletions:
    def __init__(self):
        self.payload = None

    async def create(self, **kwargs):
        self.payload = kwargs
        return SimpleNamespace(
            id="chatcmpl-test",
            model="deepseek-v4-flash-0731",
            choices=[SimpleNamespace(
                message=SimpleNamespace(content="测试回答"),
                finish_reason="stop",
            )],
            usage=SimpleNamespace(prompt_tokens=10, completion_tokens=5, total_tokens=15),
        )


class FakeModels:
    async def list(self):
        return SimpleNamespace(data=[SimpleNamespace(id="deepseek-v4-flash-0731")])


class FakeClient:
    def __init__(self):
        self.completions = FakeCompletions()
        self.chat = SimpleNamespace(completions=self.completions)
        self.models = FakeModels()

    async def close(self):
        return None


class LLMAdapterTests(unittest.TestCase):
    def setUp(self):
        self.config = LLMConfig(
            base_url="https://api.chinarouter.net/v1",
            api_key="unit-test-key-not-real",
        )
        self.fake = FakeClient()
        self.adapter = OpenAICompatibleLLMClient(self.config, client=self.fake)

    def test_chat_normalizes_response_and_usage(self):
        result = asyncio.run(self.adapter.chat(
            model="deepseek-v4-flash-0731",
            messages=[{"role": "user", "content": "测试"}],
            temperature=0,
            max_tokens=64,
        ))
        self.assertEqual(result.answer, "测试回答")
        self.assertEqual(result.total_tokens, 15)
        self.assertEqual(result.requested_model, "deepseek-v4-flash-0731")
        self.assertEqual(self.fake.completions.payload["max_tokens"], 64)
        self.assertFalse(self.fake.completions.payload["stream"])

    def test_empty_completion_can_preserve_response_metadata_for_scoring(self):
        async def empty_completion(**kwargs):
            return SimpleNamespace(
                id="empty-response",
                model="test",
                choices=[SimpleNamespace(
                    message=SimpleNamespace(content=None), finish_reason="stop"
                )],
                usage=SimpleNamespace(prompt_tokens=15, completion_tokens=1, total_tokens=16),
            )

        self.fake.completions.create = empty_completion
        messages = [{"role": "user", "content": "test"}]
        with self.assertRaises(LLMProviderError):
            asyncio.run(self.adapter.chat(model="test", messages=messages))

        adapter = OpenAICompatibleLLMClient(
            self.config, client=self.fake, allow_empty_response=True
        )
        result = asyncio.run(adapter.chat(model="test", messages=messages))
        self.assertEqual(result.answer, "")
        self.assertEqual(result.response_id, "empty-response")
        self.assertEqual(result.total_tokens, 16)

    def test_list_models(self):
        models = asyncio.run(self.adapter.list_models())
        self.assertEqual(models, ["deepseek-v4-flash-0731"])

    def test_model_credentials_work_without_global_key(self):
        with mock.patch.dict(os.environ, {
            "ID009_LLM_BASE_URL": "http://localhost/ignored",
            "ID009_LLM_TIMEOUT_SECONDS": "45",
            "ID009_LLM_MAX_RETRIES": "2",
            "ID009_LLM_TOKEN_PARAMETER": "max_completion_tokens",
        }, clear=True):
            config = LLMConfig.from_endpoint(
                base_url="https://example.com/v1/", api_key="model-test-key"
            )
        self.assertEqual(config.base_url, "https://example.com/v1")
        self.assertEqual(config.api_key, "model-test-key")
        self.assertEqual(config.timeout_seconds, 45)
        self.assertEqual(config.max_retries, 2)
        self.assertEqual(config.token_parameter, "max_completion_tokens")

    def test_model_endpoint_can_use_global_key(self):
        with mock.patch.dict(os.environ, {"ID009_LLM_API_KEY": "global-test-key"}, clear=True):
            config = LLMConfig.from_endpoint(base_url="https://example.com/v1")
        self.assertEqual(config.api_key, "global-test-key")

    def test_missing_model_and_global_key_is_reported(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            with self.assertRaisesRegex(LLMConfigurationError, "ID009_LLM_API_KEY"):
                LLMConfig.from_endpoint(base_url="https://example.com/v1")

    def test_reasoning_content_is_used_when_content_is_empty(self):
        self.fake.completions.create = self._reasoning_response
        result = asyncio.run(self.adapter.chat(
            model="deepseek-v4.1-flash",
            messages=[{"role": "user", "content": "测试"}],
            max_tokens=64,
        ))
        self.assertEqual(result.answer, "reasoning answer")

    async def _reasoning_response(self, **kwargs):
        return SimpleNamespace(
            id="chatcmpl-reasoning",
            model="deepseek-v4.1-flash",
            choices=[SimpleNamespace(
                message=SimpleNamespace(content=None, reasoning_content="reasoning answer"),
                finish_reason="stop",
            )],
            usage=SimpleNamespace(prompt_tokens=1, completion_tokens=2, total_tokens=3),
        )

    def test_http_url_rejected_outside_localhost(self):
        with self.assertRaises(LLMConfigurationError):
            LLMConfig(base_url="http://example.com/v1", api_key="test")

    def test_loopback_rejected_by_default(self):
        with self.assertRaises(LLMConfigurationError):
            LLMConfig(base_url="http://127.0.0.1:8080/v1", api_key="test")

    def test_loopback_allowed_with_flag(self):
        with mock.patch.dict(os.environ, {"ID009_LLM_ALLOW_LOCALHOST": "1"}):
            cfg = LLMConfig(base_url="http://127.0.0.1:8080/v1", api_key="test")
            self.assertIn("127.0.0.1", cfg.base_url)


if __name__ == "__main__":
    unittest.main()
