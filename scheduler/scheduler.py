import os

import requests
from dotenv import load_dotenv
from apscheduler.schedulers.blocking import BlockingScheduler

load_dotenv()

BACKEND_URL = os.getenv("BACKEND_URL")
print(BACKEND_URL)

def import_devices():
    print("Importing devices...")

    try:
        r = requests.post(BACKEND_URL, timeout=300)
        print(r.status_code)
        print(r.text)
    except Exception as e:
        print(e)


def refresh_pat():
    print("Refreshing SmartThings PAT...")

    try:
        import smartthings_pat

        token = smartthings_pat.run_once()
        if token:
            print("SmartThings PAT updated")
    except Exception as e:
        print(f"PAT refresh failed: {e}")


scheduler = BlockingScheduler()
scheduler.add_job(import_devices, "interval", minutes=10)
scheduler.add_job(refresh_pat, "interval", hours=23)
print("Scheduler started")
refresh_pat()
import_devices()
scheduler.start()
