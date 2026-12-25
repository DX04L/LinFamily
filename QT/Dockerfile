FROM python:3.11-slim
WORKDIR /app
COPY requirements-runner.txt .
RUN pip install --no-cache-dir -r requirements-runner.txt
COPY scripts/daily_qt.py scripts/run_automation.py scripts/automation_runner.py ./
ENV PYTHONUNBUFFERED=1
USER 65532:65532
ENTRYPOINT ["python","run_automation.py"]
