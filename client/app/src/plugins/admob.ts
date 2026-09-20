import {
  AdMob,
  BannerAdSize,
  BannerAdPosition,
} from "@capacitor-community/admob";

if (window.Capacitor.getPlatform() !== "android") {
  console.log(
    `AdMob: Unsupported platform (${window.Capacitor.getPlatform()})`,
  );
} else {
  AdMob.initialize()
    .then(() => {
      console.log("AdMob initialized.");
    })
    .catch((err) => {
      console.error("Error initializing AdMob: ", err.message);
    });

  function $show_banner(): void {
    AdMob.showBanner({
      adId: "ca-app-pub-6690516270288705/6940688181",
      adSize: BannerAdSize.FULL_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
    })
      .then(() => {
        console.log("Banner displayed.");
      })
      .catch((err) => {
        console.error("Error displaying banner: ", err.message);
      });
  }

  function $remove_banner(): void {
    AdMob.removeBanner()
      .then(() => {
        console.log("Banner hidden successfully.");
      })
      .catch((err) => {
        console.error("Error hiding banner: ", err.message);
      });
  }

  function $show_video(): void {
    const adId = "ca-app-pub-6690516270288705/7898187843";

    AdMob.prepareRewardVideoAd({ adId })
      .then(() => {
        console.log("Rewarded interstitial prepared.");
        return AdMob.showRewardVideoAd();
      })
      .then(() => {
        console.log("Rewarded interstitial displayed successfully.");
      })
      .catch((err) => {
        console.error(
          "Error displaying rewarded interstitial: ",
          err.message,
        );
      });
  }

  document
    .getElementById("start-playing")
    ?.addEventListener("click", () => $show_banner());

  document
    .getElementById("start_game")
    ?.addEventListener("click", () => $remove_banner());

  document
    .getElementById("game_exit")
    ?.addEventListener("click", () => $show_video());
}