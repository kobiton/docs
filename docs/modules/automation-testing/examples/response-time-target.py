import os

from appium import webdriver
from appium.options.common import AppiumOptions

username = os.environ["KOBITON_USERNAME"]
api_key = os.environ["KOBITON_API_KEY"]

options = AppiumOptions()
options.load_capabilities({
    "platformName": "Android",
    "browserName": "chrome",
    "appium:udid": os.environ["KOBITON_DEVICE_UDID"],
    "kobiton:sessionName": "Response time targets",
    "kobiton:useConfiguration": "<profile-name>",
})

driver = webdriver.Remote(
    f"https://{username}:{api_key}@api.kobiton.com/wd/hub", options=options
)

try:
    # Checked against the 2-second default
    driver.get("https://example.com")

    # Checked against 5 seconds
    driver.update_settings({"kobiton:performanceMs": 5000})
    driver.get("https://example.com/reports")

    # Not checked
    driver.update_settings({"kobiton:performanceMs": None})
    driver.get("https://example.com/download")
finally:
    driver.quit()
