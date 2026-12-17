# Google verification: YouTube access

Removes the "Google hasn't verified this app" screen when people connect YouTube.

Project: `grand-store-353915` (shown as "bigquery-public-data") · App name: **prasaar** · Login client: one, "prasaar"
Contact Google writes to: the developer email on the Branding page. Watch that inbox: Google asks its questions there.

Until this is approved, people can still connect with **Go to prasaar (unsafe)**, but only 100 Google accounts can ever do so.
On 15 December 2026, 2 of the 100 were used.

## Steps, in this order

1. [x] (done 15 December 2026) **Verify branding.** Open [Branding](https://console.cloud.google.com/auth/branding?project=grand-store-353915) and click
       **Verify branding**. Step 4 stays greyed out until this is done.
2. [x] (done 15 December 2026: https://youtu.be/RCgbIIACEcY, on the Amul Sharma channel) **Record the demo video** using the script below.
       Upload it to YouTube as **Unlisted**. Keep it there until Google has approved the app.
3. [x] (done 15 December 2026, text and video link saved) **Fill in [Data access](https://console.cloud.google.com/auth/scopes?project=grand-store-353915).** Paste the text below under
       "How will the scopes be used?", paste the video link, and click **Save**.
4. [x] (submitted 15 December 2026, under review; Google says up to 4-6 weeks, first email within 3-5 days) **Submit.** Open [Verification centre](https://console.cloud.google.com/auth/verification?project=grand-store-353915) and click
       **Prepare for verification**, then follow it to the end.
5. [ ] Answer Google's emails. They often ask for a clearer video or more detail.
   - 17 December 2026: **refused as submitted**, because our API and MCP server could reach YouTube (Developer Policies III.I.15).
     Fixed by taking YouTube out of the API and MCP server, and removing the private ingest routes
     (used by a clip-making program) altogether. The reply to send is below.

## Keep YouTube out of the API

Google approves us on the condition that no API, AI assistant or automation of ours reaches YouTube. `DASHBOARD_ONLY` in
`src/lib/platforms/catalog.ts` enforces it, and `npm run api:check` tests it. Don't add YouTube to a new API, MCP tool, webhook or
integration without asking Google first.

## Reply to Google's email of 17 December 2026

Send it only after the changes are live on prasaar.site, as a reply in the same email thread.

```text
Hello,

Thank you for the review. We have removed YouTube from our API and our MCP server for AI assistants, and deleted our internal automation endpoints. The change is live.

What changed:
- The API and MCP server cannot upload to YouTube, or create, edit, schedule, retry or delete a post that goes to YouTube. Such requests are refused.
- They do not return YouTube data. YouTube channels, posts that go to YouTube, video links, view, like and comment counts, and subscriber counts are all left out.
- YouTube works only in the Prasaar dashboard. A signed-in user chooses the video, title, description, privacy and time of each upload, and saves it themselves.
- As a second check, our publishing system stops any YouTube upload that was not saved or approved by a person in the dashboard.

Our homepage, privacy policy and API documentation now say this:
- Homepage: https://prasaar.site
- Privacy policy, YouTube section: https://prasaar.site/privacy#google
- API documentation: https://prasaar.site/docs
- API specification: https://api.prasaar.site/v1/openapi.json

The scopes we request and how we use them have not changed. The demo video still shows the current YouTube flow in the dashboard: https://youtu.be/RCgbIIACEcY

Please let us know if you need anything else.

Best regards,
Prasaar
```

## "How will the scopes be used?" (limit 1,000 characters)

```text
Prasaar is a social media scheduler. Users connect their YouTube channel, upload a video, choose a time, and Prasaar publishes it.

youtube.upload: uploads the user's scheduled videos and Shorts with their title, description, tags and privacy, and sets the thumbnail they chose.

youtube.readonly: shows the connected channel's name and picture, lists its playlists in the composer, and shows subscriber count plus views, likes and comment counts of videos posted through Prasaar on the Analytics page.

youtube: adds the uploaded video to the playlist the user picked (playlistItems.insert). Narrower scopes don't work: upload and readonly can't add to playlists, and this is the only thing we use it for. We never edit or delete existing videos.

Users may decline this scope on Google's screen; uploading still works and only playlists are unavailable.

Data is shown only to the user and their workspace, never sold or used for ads. Users can disconnect at any time, which deletes the tokens.
```

## Demo video script (3 to 4 minutes)

Record on https://prasaar.site at full screen, in English, with a channel you can post test videos to. Say aloud or add captions for what
each step does. Google wants to see the real app, the whole permission screen, and every permission being used.

Before recording: remove the YouTube channel from Prasaar, and have one playlist on the channel and a short test video ready.

1. **The app.** Open https://prasaar.site. Show the address bar and the home page, then scroll to the Privacy link and open it.
2. **Log in with Google.** Click the Google button on the login page and show Google's screen. This uses the same login client, so it must be in the video.
3. **Connect YouTube.** Go to Channels, choose Connect Channel, then YouTube.
4. **Google's permission screen.** Set the language at the bottom left to **English (United States)**. On the "Google hasn't verified this
   app" page, click through; Google expects to see it. Show the app name **prasaar** and tick all three permissions, slowly enough to read.
5. **`youtube.readonly`: the channel.** Back in Prasaar, show the connected channel's name and picture.
6. **`youtube.upload`: a video.** Open Compose, choose the channel, add the test video, type a title and description, set privacy to Unlisted.
7. **`youtube.readonly` and `youtube`: a playlist.** Open the playlist menu, show the channel's playlists, pick one. Publish now.
8. **The result.** When it says published, open the link. Show the video on YouTube, then open the playlist and show the video in it.
9. **`youtube.readonly`: stats.** Open Analytics, click **Refresh**, and show the subscriber count and the video's numbers.
10. **Disconnect.** On Channels, remove the YouTube channel.

## In place once the latest website changes are deployed

- [x] Home page explains the app and links to the privacy policy, on a domain verified in Search Console.
- [x] Privacy policy lists the Google data we access, use, store and share, and has the Limited Use statement: https://prasaar.site/privacy#google
- [x] Notice with the YouTube Terms and Google Privacy Policy where people connect a channel.
- [x] Home page, privacy and terms links on the Branding page point to prasaar.site.

## Not needed now

The YouTube API compliance audit is separate. It is only for going over the default quota of **100 video uploads a day across all of
Prasaar's users**. Public uploads work without it. Apply when daily uploads get near that:
https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits
