"""
Tác dụng của file: Cung cấp lớp cơ sở và các hàm hỗ trợ (Test Fixtures) dùng chung cho toàn bộ các file kiểm thử Backend.
Tự động khôi phục kho dữ liệu mẫu (DatabaseStore) và bộ trung gian Publish/Subscribe (PubSubBroker) trước mỗi ca kiểm thử.
"""

from __future__ import annotations

import os
import unittest

os.environ["TEAMHUB_TEST_MODE"] = "1"

from app.db.session import reset_db_store
from app.main import create_application
from app.pubsub.broker import reset_pubsub_broker


class BackendTestCase(unittest.TestCase):
    """Lớp cơ sở đảm bảo mỗi test case chạy trên môi trường dữ liệu và Pub/Sub hoàn toàn độc lập."""

    def setUp(self) -> None:
        super().setUp()
        self.store = reset_db_store()
        self.broker = reset_pubsub_broker()
        self.app = create_application()
