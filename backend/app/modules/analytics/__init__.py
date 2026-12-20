"""
Tác dụng của file: Khởi tạo phân hệ `analytics` phụ trách Tổng quan dự án và Thống kê tiến độ (Progress Statistics).
"""

from app.modules.analytics.router import router
from app.modules.analytics.service import AnalyticsService, get_analytics_service

__all__ = ["router", "AnalyticsService", "get_analytics_service"]
