from __future__ import annotations

import os
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncSession, async_sessionmaker

from x_models._contracts import PluginInterface

# 曾误写入种子/默认值的演示 Key；启动时清空并由环境变量重新注入
_LEAKED_DEMO_API_KEYS = (
    "sk-c0NWVjzh9yAto2piPdsJ0ccHEKzXKjrEmlckXvEuAbdlbo5K",
)
_DEMO_EMAIL = "sme@cuhk.edu.cn"
_DEMO_BCRYPT = "$2b$12$wKAc6mMGuWAql7IPMvQwReZOP3CM8QykfzcvHzW/lC1TF56k9Mlo."
# 旧演示账号哈希升级（仅匹配已知弱 SHA256）
_LEGACY_DEMO_EMAIL = "demo@id-x-009.local"
_LEGACY_DEMO_SHA256 = "d2b000ce0875cad8615dd8cf34f788635c959a0ce2b8a977e22caab745380b06"
_LEGACY_DEMO_BCRYPT = "$2b$12$0Yjsya0o6BzuQJDZXW8rQ.rSTynSY6ulC4uCmlXbwhSJCnJdZMQ.q"


class _Idx009Plugin:

    name = "id_x_009"

    def __init__(self) -> None:
        self._base: Any = None

    @property
    def base(self) -> Any:
        if self._base is None:
            from x_models.id_x_009.src.models.x_models import Base
            self._base = Base
        return self._base

    @property
    def required_extensions(self) -> tuple[str, ...]:
        return ()

    def set_session_maker(self, maker: async_sessionmaker[AsyncSession]) -> None:
        from x_models.id_x_009.src.models.x_models import set_session_maker
        set_session_maker(maker)
        from x_models.id_x_009.src.services.daily_eval_scheduler import (
            start_daily_eval_scheduler,
        )
        start_daily_eval_scheduler()

    async def build_tables(self, conn: AsyncConnection) -> None:
        await conn.run_sync(self.base.metadata.create_all)
        await conn.execute(
            text("ALTER TABLE eval_tasks ADD COLUMN IF NOT EXISTS error_type VARCHAR(32)")
        )
        await self._ensure_users_is_active(conn)
        await self._ensure_dataset_taxonomy_columns(conn)
        # 先去掉 version，再跑旧表迁移（ON CONFLICT 依赖 name 唯一）
        await self._drop_models_info_version(conn)
        await self._migrate_to_models_info(conn)
        await self._scrub_and_inject_api_keys(conn)
        await self._ensure_demo_user(conn)

    async def _ensure_dataset_taxonomy_columns(self, conn: AsyncConnection) -> None:
        """为 datasets 补齐 domain_key / tags_json，并按能力域回填存量行。"""
        if not await self._table_exists(conn, "datasets"):
            return
        await conn.execute(
            text(
                "ALTER TABLE datasets ADD COLUMN IF NOT EXISTS domain_key VARCHAR(64)"
            )
        )
        await conn.execute(
            text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS tags_json TEXT")
        )
        await conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_datasets_domain_key ON datasets(domain_key)"
            )
        )
        await conn.execute(
            text(
                "ALTER TABLE datasets ADD COLUMN IF NOT EXISTS view_count INTEGER DEFAULT 0"
            )
        )
        await conn.execute(
            text(
                "ALTER TABLE datasets ADD COLUMN IF NOT EXISTS updated_at "
                "TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP"
            )
        )
        await conn.execute(
            text(
                "UPDATE datasets SET view_count = 0 WHERE view_count IS NULL"
            )
        )
        await conn.execute(
            text(
                "UPDATE datasets SET updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP) "
                "WHERE updated_at IS NULL"
            )
        )
        # 延迟导入，避免插件加载期循环依赖
        from x_models.id_x_009.src.services.dataset_taxonomy import (
            DOMAIN_LABEL_TO_KEY,
            normalize_domain_key,
            resolve_tags,
            tags_for_name,
            tags_to_json,
        )

        rows = (
            await conn.execute(
                text(
                    "SELECT id, name, domain, domain_key, tags_json, view_count "
                    "FROM datasets"
                )
            )
        ).mappings().all()
        # 种子浏览量：仅在仍为 0 时回填一组演示值
        seed_views = {1: 1280, 2: 956, 3: 742, 4: 611, 5: 438, 6: 1520}
        for row in rows:
            key = row["domain_key"] or normalize_domain_key(
                domain=row["domain"], name=row["name"]
            )
            if not key and row["domain"] in DOMAIN_LABEL_TO_KEY:
                key = DOMAIN_LABEL_TO_KEY[row["domain"]]
            # 名称覆盖（如 FinQA/会计/经济 → 自研）优先；否则保留已有 tags，空则推导
            name_override = tags_for_name(row["name"])
            if name_override is not None:
                tags_json = tags_to_json(name_override)
            else:
                tags_json = row["tags_json"]
                if not tags_json:
                    tags = resolve_tags(
                        domain=row["domain"],
                        domain_key=key,
                        name=row["name"],
                    )
                    tags_json = tags_to_json(tags)
            view_count = int(row["view_count"] or 0)
            if view_count <= 0 and row["id"] in seed_views:
                view_count = seed_views[row["id"]]
            await conn.execute(
                text(
                    "UPDATE datasets SET domain_key = :domain_key, tags_json = :tags_json, "
                    "view_count = :view_count WHERE id = :id"
                ),
                {
                    "domain_key": key,
                    "tags_json": tags_json,
                    "view_count": view_count,
                    "id": row["id"],
                },
            )

    async def _ensure_users_is_active(self, conn: AsyncConnection) -> None:
        """确保 users.is_active 存在，默认 false；不改写已有 TRUE/FALSE 值。"""
        if not await self._table_exists(conn, "users"):
            return
        await conn.execute(
            text(
                """
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT FALSE
                """
            )
        )
        await conn.execute(
            text("UPDATE users SET is_active = FALSE WHERE is_active IS NULL")
        )
        await conn.execute(
            text("ALTER TABLE users ALTER COLUMN is_active SET DEFAULT FALSE")
        )
        await conn.execute(
            text("ALTER TABLE users ALTER COLUMN is_active SET NOT NULL")
        )

    async def _column_exists(self, conn: AsyncConnection, table: str, column: str) -> bool:
        result = await conn.execute(
            text(
                """
                SELECT 1
                FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = :t
                  AND column_name = :c
                """
            ),
            {"t": table, "c": column},
        )
        return result.scalar_one_or_none() is not None

    async def _drop_models_info_version(self, conn: AsyncConnection) -> None:
        """移除 models_info.version，唯一约束改为仅 name。"""
        if not await self._table_exists(conn, "models_info"):
            return
        await conn.execute(
            text("ALTER TABLE models_info DROP CONSTRAINT IF EXISTS uq_models_info_name_version")
        )
        if await self._column_exists(conn, "models_info", "version"):
            # 同名多版本时保留最小 id，并重映射外键
            await conn.execute(
                text(
                    """
                    DO $$
                    DECLARE r RECORD;
                    BEGIN
                      FOR r IN
                        SELECT a.id AS drop_id, b.keep_id
                        FROM models_info a
                        JOIN (
                          SELECT name, MIN(id) AS keep_id
                          FROM models_info
                          GROUP BY name
                          HAVING COUNT(*) > 1
                        ) b ON a.name = b.name AND a.id <> b.keep_id
                      LOOP
                        UPDATE eval_tasks SET model_id = r.keep_id WHERE model_id = r.drop_id;
                        UPDATE eval_results SET model_id = r.keep_id WHERE model_id = r.drop_id;
                        UPDATE eval_sample_results SET model_id = r.keep_id WHERE model_id = r.drop_id;
                        DELETE FROM models_info WHERE id = r.drop_id;
                      END LOOP;
                    END $$;
                    """
                )
            )
            await conn.execute(text("ALTER TABLE models_info DROP COLUMN IF EXISTS version"))
        await conn.execute(
            text(
                """
                DO $$
                BEGIN
                  IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'uq_models_info_name'
                  ) THEN
                    ALTER TABLE models_info ADD CONSTRAINT uq_models_info_name UNIQUE (name);
                  END IF;
                END $$;
                """
            )
        )

    async def _table_exists(self, conn: AsyncConnection, table: str) -> bool:
        result = await conn.execute(
            text(
                """
                SELECT 1
                FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = :t
                """
            ),
            {"t": table},
        )
        return result.scalar_one_or_none() is not None

    async def _migrate_to_models_info(self, conn: AsyncConnection) -> None:
        """将旧 models / model_info 合并进 models_info，并切换外键。"""
        has_models_info = await self._table_exists(conn, "models_info")
        has_models = await self._table_exists(conn, "models")
        has_model_info = await self._table_exists(conn, "model_info")

        if not has_models_info:
            # create_all 应已建表；兜底再确认
            await conn.run_sync(self.base.metadata.create_all)

        # Older local databases have a legacy ``models`` table without the
        # provider connection fields introduced by models_info. Add nullable
        # compatibility columns before the copy query below.
        if has_models:
            await conn.execute(text("""
                ALTER TABLE models
                  ADD COLUMN IF NOT EXISTS base_url VARCHAR(512),
                  ADD COLUMN IF NOT EXISTS api_key TEXT,
                  ADD COLUMN IF NOT EXISTS model_name VARCHAR(256),
                  ADD COLUMN IF NOT EXISTS input_price_per_1m DOUBLE PRECISION,
                  ADD COLUMN IF NOT EXISTS output_price_per_1m DOUBLE PRECISION
            """))

        # 1) 从旧 models 迁入（优先保留 id，便于外键无缝切换）
        if has_models:
            info_count = (
                await conn.execute(text("SELECT COUNT(*) FROM models_info"))
            ).scalar_one()
            if int(info_count or 0) == 0:
                await conn.execute(
                    text(
                        """
                        INSERT INTO models_info (
                            id, name, vendor, series,
                            base_url, api_key, model_name,
                            access_type, backend, params_b, context_length,
                            input_price_per_1m, output_price_per_1m, created_at
                        )
                        SELECT
                            m.id,
                            m.name,
                            COALESCE(NULLIF(m.vendor, ''), 'Unknown'),
                            COALESCE(NULLIF(m.series, ''), m.name),
                            COALESCE(NULLIF(m.base_url, ''), 'https://api.chinarouter.net/v1'),
                            COALESCE(m.api_key, ''),
                            COALESCE(NULLIF(m.model_name, ''), m.name),
                            COALESCE(NULLIF(m.access_type, ''), 'api'),
                            COALESCE(NULLIF(m.backend, ''), 'api'),
                            m.params_b,
                            COALESCE(m.context_length, 131072),
                            COALESCE(m.input_price_per_1m, 0),
                            COALESCE(m.output_price_per_1m, 0),
                            m.created_at
                        FROM models AS m
                        WHERE NOT EXISTS (
                            SELECT 1 FROM models_info AS existing
                            WHERE existing.name = m.name
                        )
                        ON CONFLICT (name) DO NOTHING
                        """
                    )
                )
            else:
                # models_info 已有数据：按 name 合并字段，并把外键从旧 id 映射到新 id
                await conn.execute(
                    text(
                        """
                        INSERT INTO models_info (
                            name, vendor, series,
                            base_url, api_key, model_name,
                            access_type, backend, params_b, context_length,
                            input_price_per_1m, output_price_per_1m, created_at
                        )
                        SELECT
                            m.name,
                            COALESCE(NULLIF(m.vendor, ''), 'Unknown'),
                            COALESCE(NULLIF(m.series, ''), m.name),
                            COALESCE(NULLIF(m.base_url, ''), 'https://api.chinarouter.net/v1'),
                            COALESCE(m.api_key, ''),
                            COALESCE(NULLIF(m.model_name, ''), m.name),
                            COALESCE(NULLIF(m.access_type, ''), 'api'),
                            COALESCE(NULLIF(m.backend, ''), 'api'),
                            m.params_b,
                            COALESCE(m.context_length, 131072),
                            COALESCE(m.input_price_per_1m, 0),
                            COALESCE(m.output_price_per_1m, 0),
                            m.created_at
                        FROM models AS m
                        ON CONFLICT (name) DO UPDATE SET
                            vendor = EXCLUDED.vendor,
                            series = EXCLUDED.series,
                            base_url = COALESCE(
                                NULLIF(models_info.base_url, ''), EXCLUDED.base_url
                            ),
                            api_key = COALESCE(
                                NULLIF(models_info.api_key, ''), EXCLUDED.api_key
                            ),
                            model_name = COALESCE(
                                NULLIF(models_info.model_name, ''), EXCLUDED.model_name
                            ),
                            access_type = COALESCE(
                                NULLIF(models_info.access_type, ''), EXCLUDED.access_type
                            ),
                            backend = COALESCE(
                                NULLIF(models_info.backend, ''), EXCLUDED.backend
                            ),
                            input_price_per_1m = COALESCE(
                                NULLIF(models_info.input_price_per_1m, 0),
                                EXCLUDED.input_price_per_1m
                            ),
                            output_price_per_1m = COALESCE(
                                NULLIF(models_info.output_price_per_1m, 0),
                                EXCLUDED.output_price_per_1m
                            )
                        """
                    )
                )
                for table in ("eval_tasks", "eval_results", "eval_sample_results"):
                    if await self._table_exists(conn, table):
                        await conn.execute(
                            text(
                                f"""
                                UPDATE {table} AS t
                                SET model_id = i.id
                                FROM models AS m
                                JOIN models_info AS i
                                  ON i.name = m.name
                                WHERE t.model_id = m.id
                                  AND t.model_id <> i.id
                                """
                            )
                        )
            await conn.execute(
                text(
                    """
                    SELECT setval(
                        pg_get_serial_sequence('models_info', 'id'),
                        GREATEST((SELECT COALESCE(MAX(id), 1) FROM models_info), 1)
                    )
                    """
                )
            )

        # 2) 从旧 model_info 补全/插入
        if has_model_info:
            await conn.execute(
                text(
                    """
                    INSERT INTO models_info (
                        name, vendor, series,
                        base_url, api_key, model_name,
                        access_type, backend, params_b, context_length,
                        input_price_per_1m, output_price_per_1m, created_at
                    )
                    SELECT
                        COALESCE(NULLIF(i.name, ''), i.model_name, 'unknown'),
                        COALESCE(NULLIF(i.vendor, ''), 'Unknown'),
                        COALESCE(NULLIF(i.series, ''), COALESCE(NULLIF(i.name, ''), i.model_name), 'unknown'),
                        COALESCE(NULLIF(i.base_url, ''), 'https://api.chinarouter.net/v1'),
                        COALESCE(i.api_key, ''),
                        COALESCE(NULLIF(i.model_name, ''), i.name, 'unknown'),
                        'api',
                        'api',
                        NULL,
                        131072,
                        COALESCE(i.input_price_per_1m, 0),
                        COALESCE(i.output_price_per_1m, 0),
                        i.created_at
                    FROM model_info AS i
                    ON CONFLICT (name) DO UPDATE SET
                        vendor = EXCLUDED.vendor,
                        series = EXCLUDED.series,
                        base_url = COALESCE(
                            NULLIF(models_info.base_url, ''),
                            EXCLUDED.base_url
                        ),
                        api_key = COALESCE(
                            NULLIF(models_info.api_key, ''),
                            EXCLUDED.api_key
                        ),
                        model_name = COALESCE(
                            NULLIF(models_info.model_name, ''),
                            EXCLUDED.model_name
                        ),
                        input_price_per_1m = COALESCE(
                            NULLIF(models_info.input_price_per_1m, 0),
                            EXCLUDED.input_price_per_1m
                        ),
                        output_price_per_1m = COALESCE(
                            NULLIF(models_info.output_price_per_1m, 0),
                            EXCLUDED.output_price_per_1m
                        )
                    """
                )
            )

        # 3) 历史评测表仍保存旧 models.id。先按模型名称映射到
        # models_info.id，再切换外键，避免旧任务因新表 ID 不连续而失败。
        if has_models:
            for table in ("eval_tasks", "eval_results", "eval_sample_results"):
                if await self._table_exists(conn, table):
                    await conn.execute(text(f"""
                        UPDATE {table} AS target
                        SET model_id = info.id
                        FROM models AS legacy
                        JOIN models_info AS info ON info.name = legacy.name
                        WHERE target.model_id = legacy.id
                    """))

        # 4) 外键切到 models_info（若仍指向 models）
        await self._repoint_model_foreign_keys(conn)

        # 5) 删除旧表（models 不用 CASCADE，避免误删仍挂旧外键的评测表）
        if has_model_info:
            await conn.execute(text("DROP TABLE IF EXISTS model_price CASCADE"))
            await conn.execute(text("DROP TABLE IF EXISTS model_info CASCADE"))
        if has_models:
            await conn.execute(text("DROP TABLE IF EXISTS models"))

    async def _repoint_model_foreign_keys(self, conn: AsyncConnection) -> None:
        """把 eval_* .model_id 外键从 models 切到 models_info。"""
        for table in ("eval_tasks", "eval_results", "eval_sample_results"):
            if not await self._table_exists(conn, table):
                continue
            await conn.execute(
                text(
                    f"""
                    DO $$
                    DECLARE
                        r RECORD;
                    BEGIN
                        FOR r IN
                            SELECT c.conname
                            FROM pg_constraint c
                            JOIN pg_class t ON t.oid = c.conrelid
                            JOIN pg_namespace n ON n.oid = t.relnamespace
                            WHERE n.nspname = 'public'
                              AND t.relname = '{table}'
                              AND c.contype = 'f'
                              AND pg_get_constraintdef(c.oid) ILIKE '%REFERENCES models(%'
                        LOOP
                            EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', '{table}', r.conname);
                        END LOOP;

                        IF NOT EXISTS (
                            SELECT 1
                            FROM pg_constraint c
                            JOIN pg_class t ON t.oid = c.conrelid
                            JOIN pg_namespace n ON n.oid = t.relnamespace
                            WHERE n.nspname = 'public'
                              AND t.relname = '{table}'
                              AND c.contype = 'f'
                              AND pg_get_constraintdef(c.oid) ILIKE '%REFERENCES models_info(%'
                        ) THEN
                            EXECUTE format(
                                'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (model_id) REFERENCES models_info(id)',
                                '{table}',
                                '{table}_model_id_fkey'
                            );
                        END IF;
                    END $$;
                    """
                )
            )

    async def _scrub_and_inject_api_keys(self, conn: AsyncConnection) -> None:
        """清除误入库明文 Key，并用 ID009_LLM_API_KEY 回填空值。"""
        if not await self._table_exists(conn, "models_info"):
            return
        for leaked in _LEAKED_DEMO_API_KEYS:
            await conn.execute(
                text("UPDATE models_info SET api_key = '' WHERE api_key = :k"),
                {"k": leaked},
            )
        env_key = os.getenv("ID009_LLM_API_KEY", "").strip()
        if not env_key:
            return
        await conn.execute(
            text(
                """
                UPDATE models_info
                SET api_key = :k
                WHERE COALESCE(NULLIF(api_key, ''), '') = ''
                """
            ),
            {"k": env_key},
        )

    async def _ensure_demo_user(self, conn: AsyncConnection) -> None:
        """预置/对齐演示账号；并将旧 demo 账号的 SHA256 哈希升级为 bcrypt。"""
        if not await self._table_exists(conn, "users"):
            return
        await conn.execute(
            text(
                """
                INSERT INTO users (email, password_hash, is_active)
                VALUES (:email, :bcrypt, TRUE)
                ON CONFLICT (email) DO UPDATE SET
                    password_hash = EXCLUDED.password_hash,
                    is_active = TRUE,
                    updated_at = CURRENT_TIMESTAMP
                """
            ),
            {"email": _DEMO_EMAIL, "bcrypt": _DEMO_BCRYPT},
        )
        await conn.execute(
            text(
                """
                UPDATE users
                SET password_hash = :bcrypt
                WHERE email = :email
                  AND password_hash = :sha256
                """
            ),
            {
                "email": _LEGACY_DEMO_EMAIL,
                "bcrypt": _LEGACY_DEMO_BCRYPT,
                "sha256": _LEGACY_DEMO_SHA256,
            },
        )


def load_plugin() -> PluginInterface:
    return _Idx009Plugin()
