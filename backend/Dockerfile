# Tác dụng của file: Định nghĩa quy trình đóng gói Docker container cho dịch vụ FastAPI Backend của TeamHub.
# Giúp đồng nhất môi trường phát triển, kiểm thử và triển khai theo đúng đề xuất kỹ thuật của dự án.

FROM python:3.13-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY tests ./tests

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
