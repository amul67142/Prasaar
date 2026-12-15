# Meta App Review: Prasaar

App: **prasaar** (App ID 1641881587565876), business portfolio **biglead.site** (verified).
Operator: **Artors**, 4th Floor, Sapphire Mall, Gurugram, Haryana, India · ai@artors.in
Live site: https://prasaar.site

Paste the text under each permission into **App Review → Permissions and Features → Request advanced access**.
Meta asks three things per permission: how the app uses it, how it adds value for the person, and a screen recording.

---

## Where it stands (15 December 2026)

A draft request is saved in Meta: [App Review > Requests](https://developers.facebook.com/apps/1641881587565876/app-review/submissions/?submission_id=1693656135721754&business_id=1007407678411160).
**Not submitted yet.** Submit everything together once, not in parts.

- [x] Both videos recorded: `.data/meta-demo/prasaar-facebook-demo.mp4` and `prasaar-instagram-demo.mp4` (on this computer only).
- [x] Text, video and agreement saved for `pages_show_list`, `pages_read_engagement`, `instagram_business_basic`,
      `instagram_business_content_publish` and `instagram_business_manage_insights`.
- [x] Data handling answered: providers Vercel, MongoDB and Resend; responsible entity BigLead, India; no data given to
      authorities; no written policy for such requests.
- [x] App icon, Website platform (`https://prasaar.site/`) and `META_TESTERS` set.
- [ ] **Add the other five** when Meta unlocks their buttons, up to 2 days after their first API call (made on 15 December):
      `pages_manage_posts`, `pages_manage_engagement`, `pages_read_user_content`, `business_management`,
      `instagram_business_manage_comments`. On 15 December the four Facebook ones were also called directly in the Graph API Explorer
      (`me/businesses`, `me/feed` with comments, an unpublished post, a comment on the demo post); all succeeded.
- [x] Advanced access for `public_profile` granted.
- [x] [Data Use Checkup](https://developers.facebook.com/apps/data-use-checkup/?app_id=1641881587565876) completed (Meta asks again every year).
- [x] Advanced access for `email` granted.
- [x] Reviewer account `amul67142+meta@gmail.com` created and verified; Facebook and Instagram are open for it.
- [x] Reviewer's password typed into Meta by the owner. If it is ever changed in Prasaar, change it in Meta's Reviewer instructions too.
- [ ] **Submit for review.** Don't change the app's settings while Meta is reviewing.

The data handling answer names BigLead and the privacy policy names Artors. The owner says BigLead is operated by Artors
(15 December 2026); the privacy policy doesn't say so yet.

---

## 1. Before you submit

- [ ] **Settings → Basic**: app icon = `brand/prasaar-icon-square-1024.png`, category = Utility and productivity,
      privacy `https://prasaar.site/privacy`, terms `https://prasaar.site/terms`,
      data deletion callback `https://prasaar.site/api/meta/data-deletion` (all already set).
- [ ] **A reviewer login for Prasaar.** Sign up at https://prasaar.site/signup with a new email
      (for example `meta-review@artors.in`), verify it, and connect nothing. Meta's reviewer connects their own
      test Page and Instagram account. Put the email and password in **"Testing instructions"** in the submission form
      only, never in this file.
- [ ] **Open Facebook and Instagram for the review.** They show as "Coming soon" to everyone else. In Vercel set
      `META_TESTERS` to your own login email and the reviewer's, separated by a comma, and redeploy. After approval set
      `META_LIVE=true`.
- [ ] **Data Use Checkup / data handling questions**: answers are in section 4.
- [ ] Record each video in **English UI**, at full screen, starting **logged out** of Prasaar, and showing Meta's own
      permission screen. Videos can be one long take covering several permissions; Meta accepts the same file
      for several permissions if the relevant part is clear (add on-screen captions or a voice-over).

---

## 2. Facebook Pages (Facebook Login for Business)

### public_profile (Advanced Access) — required for Facebook Login for Business

**How it's used:** Prasaar uses Facebook Login only to let a business owner or agency connect the Facebook Pages
they manage. We read the person's app-scoped ID to link the connection to their Prasaar workspace and to process
deauthorization and data-deletion callbacks. We don't show or store the name or profile picture.

### email — "Continue with Facebook" sign-up and login

**How it's used:** Prasaar's login and sign-up pages offer "Continue with Facebook". We read the person's email
address to create their Prasaar account, or to log them in to the account that already uses that email. We don't
email them anything except account messages (verification, password reset, post failure alerts).

**Value to the person:** Sign up and log in with one click, without another password.

**Recording:** log out of Prasaar, go to https://prasaar.site/signup, click **Continue with Facebook**, approve
Meta's screen, and show that you land in Prasaar logged in with that email (Settings shows it).

### pages_show_list

**How it's used:** After the person logs in with Facebook, Prasaar lists the Pages they manage (`/me/accounts`) so
they can pick which Pages to add as posting channels. We store only the chosen Pages' ID, name, picture and Page
access token (encrypted).

**Value to the person:** They can manage several Pages from one Prasaar workspace and choose exactly which ones
Prasaar may post to.

### pages_manage_posts

**How it's used:** Prasaar is a social media scheduler. When the person schedules or publishes a post in Prasaar's
composer and chooses a Facebook Page, Prasaar creates that post on the Page at the chosen time: text, photos,
videos and Reels (`/{page-id}/feed`, `/photos`, `/videos`, `/video_reels`). Prasaar only publishes content the person
wrote and approved in the composer. It never posts on its own.

**Value to the person:** Plan a week or month of posts once and have them go out on time across Facebook and their
other channels, without logging into each platform.

### pages_read_engagement

**How it's used:** (1) After publishing, Prasaar reads the post's permalink to link to the live post.
(2) On Prasaar's Analytics page, Prasaar reads reactions, comment and share counts for posts it published, and the
Page's follower count, so the person can see how their posts performed. Nothing is shared with third parties.

**Value to the person:** See which posts worked, next to their scheduling calendar.

### pages_read_user_content

**How it's used:** On the Analytics page, Prasaar reads the number of comments people left on posts it published for
the Page (`/{post-id}?fields=comments.summary(total_count)`). It shows only the count: Prasaar doesn't show, store or
delete the comments themselves. Meta also lists this permission as a dependency of `pages_manage_engagement`.

**Value to the person:** See how much conversation each post started, next to its reactions and shares.

### pages_manage_engagement

**How it's used:** Prasaar's composer has an optional **"First comment"** field. When filled in, Prasaar adds that
comment to the Page's own post right after publishing (`/{post-id}/comments`), for example to put links or hashtags
in the first comment instead of the post. It only comments on posts Prasaar just published for that Page.

**Value to the person:** A common publishing practice handled automatically at the moment the post goes live.

### business_management

**How it's used:** Many of our users are agencies whose clients' Pages sit in a Meta Business portfolio. This
permission lets `/me/accounts` return Pages the person manages through a business portfolio, so they can connect
those Pages. Prasaar doesn't create, change or read anything else in the portfolio.

> If Meta pushes back on this one, remove it from `META_SCOPES` in `src/lib/platforms/connect/meta.ts`; Pages the person
> manages directly still work.

### Screen recording — Facebook (one video, about 3 minutes)

1. Open https://prasaar.site, click **Login**, log in with the reviewer account.
2. **Channels → Connect Channel → Facebook Page.** Show Meta's login dialog and the **permission screen** listing the
   Pages permissions. Choose a test Page and continue.
3. Back in Prasaar, show the list of Pages (**pages_show_list**), tick the test Page, click **Add**.
4. **New Draft**: pick the Page, write "Test post from Prasaar", attach an image, fill **First comment** with a link,
   choose **Publish now**.
5. Open the post in Prasaar, click the live-post link, show the post on Facebook **and the first comment under it**
   (**pages_manage_posts**, **pages_manage_engagement**).
6. Back in Prasaar, **Analytics → Refresh stats**; show the Page's followers and the post's reactions/comments
   (**pages_read_engagement**, **pages_read_user_content**).
7. **Channels → ⋯ → Remove** the Page, to show the person can disconnect.

---

## 3. Instagram (Instagram API with Instagram Login)

### instagram_business_basic

**How it's used:** When the person connects their Instagram professional account, Prasaar reads the account ID,
username, name, profile picture and account type, to show the account as a posting channel and to check it's a
Business or Creator account. On the Analytics page it reads the follower count and each published post's like and
comment counts.

**Value to the person:** They see the right account in Prasaar and basic results for their posts.

### instagram_business_content_publish

**How it's used:** When the person schedules or publishes a post in Prasaar's composer for Instagram, Prasaar
creates the media container and publishes it at the chosen time: single image, carousel (up to 10), Reel or
Story. Prasaar only publishes content the person created and approved.

**Value to the person:** Schedule Instagram posts, carousels and Reels in advance alongside their other channels.

### instagram_business_manage_comments

**How it's used:** The composer's optional **"First comment"** field: right after a post is published, Prasaar
adds that comment to the person's own post (for links or hashtags). Prasaar doesn't read, hide or delete other
people's comments.

**Value to the person:** Keep captions clean while still adding hashtags or links as the first comment.

### instagram_business_manage_insights

**How it's used:** On Prasaar's Analytics page we show reach, views, saves and shares for posts Prasaar published
for the account, read from `/{media-id}/insights`, refreshed once a day for 30 days after publishing. Shown only
to members of the person's Prasaar workspace.

**Value to the person:** Understand which posts reach people, without opening Instagram's app for each post.

### Screen recording — Instagram (one video, about 3 minutes)

1. Open https://prasaar.site, log in with the reviewer account.
2. **Channels → Connect Channel → Instagram.** Show Instagram's login and the **permission screen** listing all four
   permissions; approve.
3. Back in Prasaar, show the connected account with its username and picture (**instagram_business_basic**).
4. **New Draft**: pick the Instagram account, attach 2–3 JPEG images (a carousel), write a caption, fill
   **First comment** with hashtags, **Publish now**.
5. Open the post on Instagram: show the carousel and the first comment (**content_publish**, **manage_comments**).
6. In Prasaar, **Analytics → Refresh stats**: show likes, comments, reach, views, saves (**manage_insights**) and
   followers (**basic**).
7. **Channels → Remove** the account.

---

## 4. Data handling answers

- **What we store:** Page / Instagram account ID, name, username, picture URL, access tokens (encrypted with
  AES-256-GCM), IDs and permalinks of posts Prasaar published, and their engagement counts.
- **Why:** only to publish the person's scheduled posts and show them their results.
- **Sharing:** none. No data is sold or used for ads.
- **Processors of Meta data:** Vercel (hosting, Mumbai region), MongoDB Atlas (database, Mumbai), Resend (failure emails name
  the Page or account). Cloudflare R2 (the person's uploaded media) and Upstash (job queue, only our own post ID) get no Meta data.
- **Retention / deletion:** removing a channel in Prasaar deletes it and its tokens at once. Deauthorizing the app
  on Facebook or Instagram (callback at `/api/meta/deauthorize`) immediately stops all posting to those accounts.
  A data-deletion request (callback at `/api/meta/data-deletion`) deletes the stored accounts and their tokens; the
  person can also email ai@artors.in. Publish logs are kept 90 days.
- **Security:** HTTPS everywhere, tokens encrypted at rest, workspace-scoped access with roles, signed upload URLs.
- **Responsible entity:** BigLead, India (the user's answer on 15 December 2026).

---

## 5. After approval

1. Switch **App Mode** from Development to **Live** (top bar of the Meta app dashboard).
2. Ask every connected account to **Reconnect** once, so its token carries the newly approved permissions.
3. Test with an account that has **no role** on the app (not admin, developer or tester): connect, post, Analytics.
