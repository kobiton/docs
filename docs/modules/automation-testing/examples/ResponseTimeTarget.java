import io.appium.java_client.android.AndroidDriver;
import java.net.URL;
import java.util.Collections;
import org.openqa.selenium.MutableCapabilities;

public class ResponseTimeTarget {
  public static void main(String[] args) throws Exception {
    String username = System.getenv("KOBITON_USERNAME");
    String apiKey = System.getenv("KOBITON_API_KEY");

    MutableCapabilities capabilities = new MutableCapabilities();
    capabilities.setCapability("platformName", "Android");
    capabilities.setCapability("browserName", "chrome");
    capabilities.setCapability("appium:udid", System.getenv("KOBITON_DEVICE_UDID"));
    capabilities.setCapability("kobiton:sessionName", "Response time targets");
    capabilities.setCapability("kobiton:useConfiguration", "<profile-name>");

    URL hub = new URL("https://" + username + ":" + apiKey + "@api.kobiton.com/wd/hub");
    AndroidDriver driver = new AndroidDriver(hub, capabilities);

    try {
      // Checked against the 2-second default
      driver.get("https://example.com");

      // Checked against 5 seconds
      driver.setSetting("kobiton:performanceMs", 5000);
      driver.get("https://example.com/reports");

      // Not checked
      driver.setSettings(Collections.singletonMap("kobiton:performanceMs", null));
      driver.get("https://example.com/download");
    } finally {
      driver.quit();
    }
  }
}
