"""Automation Engine v0.1: trusted, build-time task definitions only."""
import json
import subprocess
import sys
import time

def emit(event, **fields):
    print(json.dumps({"engine": "automation-v0.1", "event": event, **fields}, ensure_ascii=False), flush=True)

def run_steps(steps, execute=subprocess.run, clock=time.monotonic, log=emit):
    """Run all declared steps sequentially; optional failure is recorded, not fatal.
    No shell, no arbitrary remote input, no raw child output or secrets in logs.
    Host must provide concurrency fencing and an overall execution deadline.
    """
    failed = False
    for step in steps:
        name, argv, env, timeout, required = step
        start = clock()
        log("step_start", step=name)
        try:
            result = execute(argv, env=env, timeout=timeout, check=False,
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, shell=False)
            code = result.returncode
            status = "ok" if code == 0 else "failed"
        except subprocess.TimeoutExpired:
            status, code = "timeout", None
        except OSError:
            status, code = "launch_failed", None
        log("step_end", step=name, status=status, exit_code=code,
            elapsed_seconds=round(clock()-start, 2), required=required)
        failed = failed or (required and status != "ok")
    log("job_end", status="failed" if failed else "ok")
    return 1 if failed else 0
