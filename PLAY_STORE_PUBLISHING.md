# Play Store Publishing Guide

## 1. Create a Google Play Console account
- Go to https://play.google.com/console
- Pay the one-time registration fee
- Create a new app entry

## 2. Build a signed Android App Bundle
- Open the Android project in Android Studio from the android folder
- Choose Build > Generate Signed Bundle / APK
- Select Android App Bundle
- Create or use a keystore
- Build the release bundle

## 3. Upload the app bundle
- In Play Console, go to Release > Production
- Upload the generated AAB file from:
  - android/app/build/outputs/bundle/release/app-release.aab

## 4. Fill in store listing details
Use the text from PLAY_STORE_LISTING.md and PRIVACY_POLICY.md

## 5. Submit for review
- Add screenshots
- Add privacy policy URL
- Set content rating
- Submit the app for review

## 6. Install from Play Store
Once approved, the app will appear in the Play Store and can be installed directly.
