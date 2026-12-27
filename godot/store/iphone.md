# Put the game on your iPhone from a Windows laptop

You need the file `OpenWorld-iPhone.ipa`, the laptop, a cable, and an Apple ID. A free Apple ID is enough.

1. On the laptop, install iTunes and iCloud from Apple's own website, not from the Microsoft Store. Sideloadly needs them.
2. Install Sideloadly from sideloadly.io. Only use that site.
3. Connect the iPhone with the cable. Unlock it and tap **Trust**.
4. Open Sideloadly and drag `OpenWorld-iPhone.ipa` into it. Pick your iPhone.
5. Type your Apple ID and press **Start**. A second Apple ID made only for this is safer than your main one.
6. On the iPhone, open Settings, General, VPN & Device Management. Tap your Apple ID, then **Trust**.
7. On iOS 16 or later, also open Settings, Privacy & Security, Developer Mode, and turn it on. The phone restarts.
8. Open the game.

With a free Apple ID the app stops opening after 7 days. Connect the phone and do steps 4 and 5 again. Install over the old app and your progress stays. Deleting the app deletes your progress.

An Apple developer account costs $99 a year. With it the app lasts a year, and you can send it to friends with TestFlight.

# Make the file again

GitHub builds it on one of its own Macs: on the repository's page open **Actions**, **iPhone app**, then the newest run. The file is at the bottom of the page, under Artifacts. It comes as a zip; unzip it first.
