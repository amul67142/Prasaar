# Prasaar API

Schedule and publish social posts from your own code, or from an AI assistant.

| | |
|---|---|
| REST API | `https://api.prasaar.site/v1` |
| MCP server (AI assistants) | `https://api.prasaar.site/mcp` |
| OpenAPI file (Postman, code generators) | [https://api.prasaar.site/v1/openapi.json](https://api.prasaar.site/v1/openapi.json) |
| Public docs | [https://prasaar.site/docs](https://prasaar.site/docs) |
| Create a key | [https://prasaar.site/api-keys](https://prasaar.site/api-keys) |

**Test results, 15 December 2026:** 91 of 91 checks passed on a test server, covering all 14 endpoints and all 14 MCP tools. 17 of 17 checks passed on the live API without a key. See [Test results](#test-results) for each check and what was not tested.

## Contents

1. [Start here](#start-here)
2. [Keys and workspaces](#keys-and-workspaces)
3. [Endpoints](#endpoints)
4. [Post fields](#post-fields)
5. [Platform limits](#platform-limits)
6. [Errors](#errors)
7. [MCP for AI assistants](#mcp-for-ai-assistants)
8. [Test results](#test-results)

## Start here

1. Sign in at [https://prasaar.site](https://prasaar.site) and connect at least one account under Channels. The API can't connect accounts.
2. Create a key under **API**. It starts with `pk_live_` and is shown once, so save it.
3. Check the key:

```bash
curl https://api.prasaar.site/v1/me -H "Authorization: Bearer pk_live_YOUR_KEY"
```

4. Save a draft. Nothing is published:

```bash
curl https://api.prasaar.site/v1/posts \
  -H "Authorization: Bearer pk_live_YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content": "My first API post", "platforms": ["linkedin"]}'
```

**Postman:** choose Import, paste `https://api.prasaar.site/v1/openapi.json`, then set the collection's authorization to Bearer Token with your key.

## Keys and workspaces

- Send the key as `Authorization: Bearer pk_live_YOUR_KEY`. Tools that can't set that header can send `X-Prasaar-Key: pk_live_YOUR_KEY`.
- A key acts as the person who made it, with their role. A viewer's key can read but not post.
- A key covers one workspace, or all of yours. With an all-workspaces key, name the workspace on each request: `X-Prasaar-Workspace: Sunrise Cafe` (name or id) or `?workspace=`.
- Keep keys on your server, never in a web page or app. Revoke a leaked key on the API page; it stops working at once.
- Each key can make 300 requests a minute.
- Free plan: 3 connected accounts, 20 posts a month, scheduling up to 30 days ahead, videos up to 100 MB.

## Endpoints

| Request | What it does |
|---|---|
| [`GET /me`](#get-me) | The workspace this key acts in, your role, timezone and plan limits. |
| [`GET /workspaces`](#get-workspaces) | Workspaces this key can act in (agencies: every client). |
| [`GET /channels`](#get-channels) | Connected accounts with id, platform, name and status. |
| [`GET /platforms`](#get-platforms) | Rules per platform: text limits, media types and counts, formats. |
| [`POST /posts`](#post-posts) | Create a post: draft, scheduled, queued or published now. |
| [`GET /posts`](#get-posts) | List posts, newest first. |
| [`GET /posts/{id}`](#get-postsid) | One post with each account's delivery status, permalink, error and stats. |
| [`PATCH /posts/{id}`](#patch-postsid) | Change a draft or scheduled post. Only the fields you send change. |
| [`DELETE /posts/{id}`](#delete-postsid) | Delete a post. Copies already published stay on the platforms. |
| [`POST /posts/{id}/retry`](#post-postsidretry) | Retry every failed delivery of a post. |
| [`POST /media/import`](#post-mediaimport) | Copy a public https image, video or PDF into the media library. |
| [`POST /media`](#post-media) | Start an upload of a local file: returns a media id and a signed PUT URL. |
| [`POST /media/{id}/complete`](#post-mediaidcomplete) | After the PUT: checks the file and marks it ready to attach. |
| [`GET /analytics`](#get-analytics) | Likes, comments, shares, views, reach, followers and top posts. |

The answers below are real ones from the test run, with addresses changed to the live ones.

### GET /me

The workspace this key acts in, your role, timezone and plan limits.

```bash
curl "https://api.prasaar.site/v1/me" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "workspace": {
    "id": "6b20f30c94f29a5acc1e614f",
    "name": "Acme Realty",
    "type": "personal",
    "timezone": "Asia/Kolkata"
  },
  "role": "owner",
  "plan": {
    "name": "Free",
    "price": "Free",
    "maxChannels": 3,
    "postsPerMonth": 20,
    "maxScheduleDays": 30,
    "maxVideoMB": 100
  },
  "channelsConnected": 1,
  "dashboard": "https://prasaar.site"
}
```

### GET /workspaces

Workspaces this key can act in (agencies: every client).

```bash
curl "https://api.prasaar.site/v1/workspaces" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "workspaces": [
    {
      "id": "6b20f30c94f29a5acc1e614f",
      "name": "Acme Realty",
      "role": "owner",
      "type": "personal"
    },
    {
      "id": "6b20f30c94f29a5acc1e6151",
      "name": "Sunrise Cafe",
      "role": "editor",
      "type": "client"
    }
  ]
}
```

### GET /channels

Connected accounts with id, platform, name and status.

```bash
curl "https://api.prasaar.site/v1/channels" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "channels": [
    {
      "id": "6b20f30c7ef355e00ddfdd44",
      "platform": "mastodon",
      "name": "Acme Realty",
      "username": "acme",
      "status": "active"
    }
  ]
}
```

### GET /platforms

Rules per platform: text limits, media types and counts, formats.

```bash
curl "https://api.prasaar.site/v1/platforms" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200), one platform shown:

```json
{
  "platforms": [
    {
      "platform": "linkedin",
      "label": "LinkedIn",
      "available": true,
      "maxChars": 3000,
      "requiresMedia": false,
      "maxImages": 20,
      "maxVideos": 1,
      "maxDocuments": 1,
      "imageTypes": [
        "image/jpeg",
        "image/png",
        "image/gif"
      ],
      "videoTypes": [
        "video/mp4"
      ],
      "formats": [
        "feed"
      ],
      "firstComment": true,
      "analytics": []
    }
  ]
}
```

### POST /posts

Create a post: draft, scheduled, queued or published now. Send an Idempotency-Key header so a retry never creates a second post. Returns 201 with the post.

```bash
curl -X POST "https://api.prasaar.site/v1/posts" \
  -H "Authorization: Bearer pk_live_YOUR_KEY" \
  -H "Idempotency-Key: launch-post-1" \
  -H "Content-Type: application/json" \
  -d '{
  "content": "Site visits open this Sunday!",
  "platforms": [
    "mastodon"
  ],
  "media": [
    "6b20f30efc74f87d7d20ea57"
  ],
  "scheduledAt": "2026-12-18T08:00:00.000Z"
}'
```

Answer (HTTP 201):

```json
{
  "id": "6b20f319fc74f87d7d20ea5c",
  "status": "scheduled",
  "content": "Site visits open this Sunday!",
  "scheduledAt": "2026-12-18T08:00:00.000Z",
  "platformSettings": {},
  "media": [
    {
      "id": "6b20f30efc74f87d7d20ea57",
      "url": "https://storage.example/media/6b20f30c94f29a5acc1e614f/6UtHcDjhJ9F4Ph-E--NVNHNk.png",
      "kind": "image",
      "filename": "apple-icon"
    }
  ],
  "deliveries": [
    {
      "channelId": "6b20f30c7ef355e00ddfdd44",
      "channel": "Acme Realty",
      "platform": "mastodon",
      "status": "scheduled",
      "scheduledAt": "2026-12-18T08:00:00.000Z"
    }
  ],
  "channelIds": [
    "6b20f30c7ef355e00ddfdd44"
  ],
  "source": "api",
  "createdAt": "2026-12-15T07:58:17.337Z",
  "updatedAt": "2026-12-15T07:58:17.337Z",
  "url": "https://prasaar.site/posts/6b20f319fc74f87d7d20ea5c"
}
```

### GET /posts

List posts, newest first.

| Query | Meaning | Values |
|---|---|---|
| `status` | Only posts in this state. | draft, scheduled, publishing, published, partially_published, failed |
| `platform` | Only posts going to this platform. | instagram, facebook, linkedin, youtube, telegram, bluesky, mastodon |
| `from` | Scheduled on or after this time (ISO 8601 with offset). |  |
| `to` | Scheduled on or before this time (ISO 8601 with offset). |  |
| `limit` | Posts per page, 1 to 100. Default 25. |  |
| `cursor` | nextCursor from the previous page. |  |

```bash
curl "https://api.prasaar.site/v1/posts?limit=2" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "posts": [
    {
      "id": "6b20f319fc74f87d7d20ea65",
      "status": "published",
      "content": "Hello from the API",
      "scheduledAt": "2026-12-15T07:58:17.594Z",
      "createdAt": "2026-12-15T07:58:17.596Z",
      "deliveries": [
        {
          "channelId": "6b20f30c7ef355e00ddfdd44",
          "channel": "Acme Realty",
          "platform": "mastodon",
          "status": "published",
          "permalink": "https://mastodon.example/@acme/1001"
        }
      ]
    },
    {
      "id": "6b20f319fc74f87d7d20ea63",
      "status": "draft",
      "content": "Photo from a link",
      "createdAt": "2026-12-15T07:58:17.575Z",
      "deliveries": []
    }
  ],
  "nextCursor": "6b20f319fc74f87d7d20ea63"
}
```

### GET /posts/{id}

One post with each account's delivery status, permalink, error and stats.

```bash
curl "https://api.prasaar.site/v1/posts/6b20f319fc74f87d7d20ea65" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "id": "6b20f319fc74f87d7d20ea65",
  "status": "published",
  "content": "Hello from the API",
  "scheduledAt": "2026-12-15T07:58:17.594Z",
  "firstComment": "Link in bio",
  "platformSettings": {},
  "media": [],
  "deliveries": [
    {
      "channelId": "6b20f30c7ef355e00ddfdd44",
      "channel": "Acme Realty",
      "platform": "mastodon",
      "status": "published",
      "scheduledAt": "2026-12-15T07:58:17.594Z",
      "publishedAt": "2026-12-15T07:58:17.618Z",
      "permalink": "https://mastodon.example/@acme/1001"
    }
  ],
  "channelIds": [
    "6b20f30c7ef355e00ddfdd44"
  ],
  "source": "api",
  "createdAt": "2026-12-15T07:58:17.596Z",
  "updatedAt": "2026-12-15T07:58:17.623Z",
  "url": "https://prasaar.site/posts/6b20f319fc74f87d7d20ea65"
}
```

### PATCH /posts/{id}

Change a draft or scheduled post. Only the fields you send change.

```bash
curl -X PATCH "https://api.prasaar.site/v1/posts/6b20f319fc74f87d7d20ea5c" \
  -H "Authorization: Bearer pk_live_YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
  "content": "Site visits open this Saturday!"
}'
```

Answer (HTTP 200):

```json
{
  "id": "6b20f319fc74f87d7d20ea5c",
  "status": "scheduled",
  "content": "Site visits open this Saturday!",
  "scheduledAt": "2026-12-18T08:00:00.000Z",
  "platformSettings": {},
  "media": [
    {
      "id": "6b20f30efc74f87d7d20ea57",
      "url": "https://storage.example/media/6b20f30c94f29a5acc1e614f/6UtHcDjhJ9F4Ph-E--NVNHNk.png",
      "kind": "image",
      "filename": "apple-icon"
    }
  ],
  "deliveries": [
    {
      "channelId": "6b20f30c7ef355e00ddfdd44",
      "channel": "Acme Realty",
      "platform": "mastodon",
      "status": "scheduled",
      "scheduledAt": "2026-12-18T08:00:00.000Z"
    }
  ],
  "channelIds": [
    "6b20f30c7ef355e00ddfdd44"
  ],
  "source": "api",
  "createdAt": "2026-12-15T07:58:17.337Z",
  "updatedAt": "2026-12-15T07:58:18.975Z",
  "url": "https://prasaar.site/posts/6b20f319fc74f87d7d20ea5c"
}
```

### DELETE /posts/{id}

Delete a post. Copies already published stay on the platforms.

```bash
curl -X DELETE "https://api.prasaar.site/v1/posts/6b20f319fc74f87d7d20ea59" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "deleted": true,
  "id": "6b20f319fc74f87d7d20ea59"
}
```

### POST /posts/{id}/retry

Retry every failed delivery of a post.

```bash
curl -X POST "https://api.prasaar.site/v1/posts/6b20f31bfc74f87d7d20ea6f/retry" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "id": "6b20f31bfc74f87d7d20ea6f",
  "status": "publishing",
  "content": "Will fail first",
  "scheduledAt": "2026-12-15T07:58:19.104Z",
  "platformSettings": {},
  "media": [],
  "deliveries": [
    {
      "channelId": "6b20f30c7ef355e00ddfdd44",
      "channel": "Acme Realty",
      "platform": "mastodon",
      "status": "scheduled",
      "scheduledAt": "2026-12-15T07:58:20.180Z"
    }
  ],
  "channelIds": [
    "6b20f30c7ef355e00ddfdd44"
  ],
  "source": "api",
  "createdAt": "2026-12-15T07:58:19.106Z",
  "updatedAt": "2026-12-15T07:58:20.181Z",
  "url": "https://prasaar.site/posts/6b20f31bfc74f87d7d20ea6f"
}
```

### POST /media/import

Copy a public https image, video or PDF into the media library.

```bash
curl -X POST "https://api.prasaar.site/v1/media/import" \
  -H "Authorization: Bearer pk_live_YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
  "url": "https://prasaar.site/apple-icon"
}'
```

Answer (HTTP 201):

```json
{
  "media": {
    "id": "6b20f30efc74f87d7d20ea57",
    "url": "https://storage.example/media/6b20f30c94f29a5acc1e614f/6UtHcDjhJ9F4Ph-E--NVNHNk.png",
    "kind": "image",
    "mime": "image/png",
    "filename": "apple-icon",
    "sizeBytes": 6424,
    "status": "ready",
    "width": 180,
    "height": 180
  }
}
```

### POST /media

Start an upload of a local file: returns a media id and a signed PUT URL.

```bash
curl -X POST "https://api.prasaar.site/v1/media" \
  -H "Authorization: Bearer pk_live_YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
  "filename": "photo.png",
  "mime": "image/png",
  "sizeBytes": 70
}'
```

Answer (HTTP 201):

```json
{
  "media": {
    "id": "6b20f30efc74f87d7d20ea58",
    "url": "https://storage.example/media/6b20f30c94f29a5acc1e614f/zbfjkxEnEtmNfoVuMOrd6YtD.png",
    "kind": "image",
    "mime": "image/png",
    "filename": "photo.png",
    "sizeBytes": 70,
    "status": "uploading"
  },
  "upload": {
    "url": "https://storage.example/media/6b20f30c94f29a5acc1e614f/zbfjkxEnEtmNfoVuMOrd6YtD.png?…signature…",
    "method": "PUT",
    "headers": {
      "Content-Type": "image/png"
    },
    "expiresAt": "2026-12-15T08:58:06.000Z",
    "instructions": "PUT the file's bytes to upload.url with exactly these headers, then call complete for this media id."
  }
}
```

Next, send the file to `upload.url` with the same `Content-Type`. The link works for one hour and only for a file of exactly the size you gave:

```bash
curl -X PUT "UPLOAD_URL" -H "Content-Type: image/png" --data-binary @photo.png
```

Then call `POST /media/{id}/complete`, and use the media id in `media` when creating a post. For a file that is already online, `mediaUrls` or `POST /media/import` is simpler.

### POST /media/{id}/complete

After the PUT: checks the file and marks it ready to attach.

```bash
curl -X POST "https://api.prasaar.site/v1/media/6b20f30efc74f87d7d20ea58/complete" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "media": {
    "id": "6b20f30efc74f87d7d20ea58",
    "url": "https://storage.example/media/6b20f30c94f29a5acc1e614f/zbfjkxEnEtmNfoVuMOrd6YtD.png",
    "kind": "image",
    "mime": "image/png",
    "filename": "photo.png",
    "sizeBytes": 70,
    "status": "ready",
    "width": 1,
    "height": 1
  }
}
```

### GET /analytics

Likes, comments, shares, views, reach, followers and top posts.

| Query | Meaning | Values |
|---|---|---|
| `range` | Days to cover. Default 30. | 7, 30, 90 |

```bash
curl "https://api.prasaar.site/v1/analytics?range=7" \
  -H "Authorization: Bearer pk_live_YOUR_KEY"
```

Answer (HTTP 200):

```json
{
  "rangeDays": 7,
  "totals": {
    "posts": 2,
    "engagement": 108,
    "likes": 84,
    "comments": 10,
    "shares": 14,
    "saves": 0,
    "views": 0,
    "reach": 0
  },
  "previousPeriod": {
    "posts": 0,
    "engagement": 0,
    "likes": 0,
    "comments": 0,
    "shares": 0,
    "saves": 0,
    "views": 0,
    "reach": 0
  },
  "followers": {
    "now": 1280,
    "history": [
      {
        "day": "2026-12-15",
        "value": 1280
      }
    ]
  },
  "channels": [
    {
      "id": "6b20f30c7ef355e00ddfdd44",
      "platform": "mastodon",
      "name": "Acme Realty",
      "followers": 1280,
      "posts": 2,
      "engagement": 108
    }
  ],
  "topPosts": [
    {
      "postId": "6b20f31bfc74f87d7d20ea6f",
      "platform": "mastodon",
      "channel": "Acme Realty",
      "publishedAt": "2026-12-15T07:58:20.673Z",
      "text": "Will fail first",
      "metrics": {
        "likes": 42,
        "comments": 5,
        "shares": 7
      },
      "engagement": 54,
      "permalink": "https://mastodon.example/@acme/1003"
    },
    {
      "postId": "6b20f319fc74f87d7d20ea65",
      "platform": "mastodon",
      "channel": "Acme Realty",
      "publishedAt": "2026-12-15T07:58:17.618Z",
      "text": "Hello from the API",
      "metrics": {
        "likes": 42,
        "comments": 5,
        "shares": 7
      },
      "engagement": 54,
      "permalink": "https://mastodon.example/@acme/1001"
    }
  ],
  "lastCollectedAt": "2026-12-15T07:58:21.253Z"
}
```

## Post fields

For `POST /posts` and `PATCH /posts/{id}`. Unknown fields are refused.

| Field | Type | Meaning |
|---|---|---|
| `content` | string | The post text, shared by every account. |
| `platforms` | string[] | Platform names (instagram, facebook, linkedin, youtube, telegram, bluesky, mastodon): every active account on them. |
| `channels` | string[] | Or exact channel ids from GET /channels. |
| `mediaUrls` | string[] | Up to 10 public https URLs, downloaded and attached. |
| `media` | string[] | Or media ids you uploaded or imported. |
| `scheduledAt` | ISO 8601 | Publish at this time. Include an offset, e.g. 2026-12-20T09:00:00+05:30. |
| `publishNow` | boolean | Publish immediately. |
| `queue` | boolean | Take the next free slot from the workspace's posting times. |
| `draft` | boolean | Save as a draft. Also the default when no time field is given. |
| `firstComment` | string | Posted as the first comment right after publishing, where supported. |
| `platformSettings` | object | Per platform, e.g. { "linkedin": { "content": "…" }, "instagram": { "format": "reel" }, "youtube": { "title": "…", "privacy": "unlisted", "format": "reel", "tags": ["…"] } }. |

**When it goes out:** use one of `scheduledAt`, `publishNow`, `queue` or `draft`. With none of them, the post is saved as a draft.

**Avoid double posts:** send an `Idempotency-Key` header, any unique text of up to 200 characters. Repeating the same request with the same key within 24 hours returns the first post instead of making another.

**Post status:** `draft`, `scheduled`, `publishing`, `published`, `partially_published` (some accounts failed) or `failed`. Publishing happens after the answer, so call `GET /posts/{id}` to see the result and the link for each account.

### platformSettings

Options for one platform, by platform name, for example `{"linkedin": {"content": "Text only for LinkedIn"}}`.

| Option | Platforms | Meaning |
|---|---|---|
| `content` | All | Replaces the post text on this platform. |
| `firstComment` | All | Replaces the first comment on this platform, where supported. |
| `format` | Instagram, Facebook, YouTube | `feed`, `reel` or `story`. On YouTube, `reel` means a Short. |
| `title` | YouTube | Video title. |
| `privacy` | YouTube | `public`, `unlisted` or `private`. |
| `tags` | YouTube | List of tags. |
| `madeForKids` | YouTube | true or false. |
| `thumbnailId` | YouTube | Media id of a JPEG or PNG under 2 MB. |
| `notifySubscribers`, `embeddable`, `aiContent`, `paidPromotion` | YouTube | true or false. |

## Platform limits

From `GET /platforms`, which always has the current values.

| Platform | Text limit | Images | Videos | PDFs | Needs media | First comment | Formats | Ready |
|---|---|---|---|---|---|---|---|---|
| Facebook Page | 63,206 | 10 | 1 | 0 | No | Yes | feed, reel | Coming soon |
| Instagram | 2,200 | 10 | 10 | 0 | Yes | Yes | feed, reel, story | Coming soon |
| LinkedIn | 3,000 | 20 | 1 | 1 | No | Yes | feed | Yes |
| Telegram | 4,096 | 10 | 10 | 1 | No | No | feed | Yes |
| Bluesky | 300 | 4 | 0 | 0 | No | No | feed | Yes |
| Mastodon | 500 | 4 | 1 | 0 | No | Yes | feed | Yes |
| YouTube | 5,000 | 0 | 1 | 0 | Yes | No | feed, reel | Yes |

Files: JPEG, PNG, GIF and WebP up to 20 MB; PDF up to 100 MB; MP4 and MOV up to the plan's limit. Some platforms accept fewer types or smaller files; a post that breaks a platform's rules is refused with `VALIDATION_FAILED` before anything is sent.

## Errors

Every error has the same shape. Act on `code`; `message` is for people.

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Send your API key as `Authorization: Bearer pk_live_…`. Create one in Prasaar under API."
  }
}
```

| Code | HTTP | Meaning |
|---|---|---|
| `UNAUTHORIZED` | 401 | Missing, unknown or revoked key. |
| `FORBIDDEN` | 403 | Your role in this workspace can't do that (e.g. a viewer creating posts). |
| `NO_WORKSPACE` | 403 | The key's owner no longer belongs to its workspace. |
| `WORKSPACE_NOT_FOUND` | 404 | The workspace you named isn't one this key can use. |
| `NOT_FOUND` | 404 | No post or media with that id in this workspace. |
| `INVALID_JSON` | 400 | The body isn't valid JSON. |
| `INVALID_REQUEST` | 400 | A field is missing, has the wrong type, or isn't a known field. |
| `VALIDATION_FAILED` | 422 | The post breaks a platform's rules. details lists the problems per account. |
| `CHANNEL_NOT_CONNECTED` | 400 | No active account on a platform you named. |
| `CHANNEL_NOT_ACTIVE` | 400 | An account needs to be reconnected in the dashboard first (409 when retrying). |
| `CHANNEL_NOT_FOUND` | 400 | A channel id isn't in this workspace. INVALID_ID means it isn't an id at all. |
| `NO_CHANNELS` | 400 | A post with a time needs at least one account. |
| `AMBIGUOUS_TIME` | 400 | More than one of scheduledAt, publishNow, queue, draft. |
| `SCHEDULED_TIME_IN_PAST` | 400 | scheduledAt has already passed. |
| `QUEUE_NO_SLOTS` | 400 | No posting times are set on the Queue page. QUEUE_FULL: none free in the next 90 days. |
| `POST_NOT_EDITABLE` | 409 | The post is publishing or already published. |
| `POST_PUBLISHING` | 409 | Can't delete a post while it is being sent. Try again in a minute. |
| `NOTHING_TO_RETRY` | 409 | None of the post's deliveries have failed. |
| `MEDIA_TYPE_UNSUPPORTED` | 400 | Not a JPEG, PNG, GIF, WebP, MP4, MOV or PDF. |
| `MEDIA_TOO_LARGE` | 413 | Over the limit: images 20 MB, PDFs 100 MB, videos per plan (Free: 100 MB). |
| `MEDIA_NOT_FOUND` | 400 | An attached media id doesn't exist in this workspace. |
| `MEDIA_NOT_READY` | 400 | An attached file hasn't finished uploading. |
| `UPLOAD_MISSING` | 409 | complete was called before the file arrived. |
| `MEDIA_URL_INVALID` | 400 | A media URL isn't a public https link. |
| `MEDIA_FETCH_FAILED` | 400 | A media URL didn't return a file. |
| `IDEMPOTENCY_IN_PROGRESS` | 409 | The first request with this Idempotency-Key is still running. |
| `IDEMPOTENCY_KEY_REUSED` | 422 | That Idempotency-Key was used for a different request. |
| `CHANNEL_LIMIT` | 402 | The plan's connected-account limit is reached (Free: 3). |
| `POST_LIMIT` | 402 | The plan's posts this month are used up (Free: 20). |
| `SCHEDULE_TOO_FAR` | 400 | scheduledAt is further ahead than the plan allows (Free: 30 days). |
| `RATE_LIMITED` | 429 | Over 300 requests a minute for this key. Wait for Retry-After seconds. |
| `INTERNAL` | 500 | A fault on our side. Safe to retry with the same Idempotency-Key. |

## MCP for AI assistants

Lets Claude, Cursor, VS Code and other assistants use Prasaar with the same keys. In Claude Code:

```bash
claude mcp add --transport http prasaar https://api.prasaar.site/mcp --header "Authorization: Bearer pk_live_YOUR_KEY"
```

Setup for other apps is at [https://prasaar.site/docs#mcp](https://prasaar.site/docs#mcp).

| Tool | What it does | Required |
|---|---|---|
| `list_workspaces` | Workspaces (for agencies: client workspaces) this key can act in, with your role in each. | – |
| `get_account` | The workspace in use, your role, its timezone and plan limits. | – |
| `list_channels` | Connected social accounts (channels) with their platform, name and status. Use the ids in create_post. | – |
| `get_platform_rules` | Character limits, media types and counts, formats and stats available for each platform. | – |
| `list_posts` | Posts newest first, with each account's delivery status. Filter by status, platform or a date range on the scheduled time. | – |
| `get_post` | One post: text, media, schedule, and per-account status, permalink, error and stats. | `postId` |
| `create_post` | Create a post for one or more accounts: a draft (no time given), scheduled (scheduledAt), queued (queue) or immediate (publishNow). Checks every platform's rules before saving and reports problems per account. | – |
| `update_post` | Change a draft or scheduled post. Only the fields given change; giving a time field reschedules it. | `postId` |
| `delete_post` | Delete a post and cancel deliveries that haven't gone out. Copies already published stay on the platforms. Confirm with the user first. | `postId` |
| `retry_post` | Retry every failed delivery of a post (after the user fixed the cause, e.g. reconnected an account). | `postId` |
| `import_media` | Copy a public https image, video or PDF into the workspace's media library. Returns a media id for create_post. | `url` |
| `create_media_upload` | For local files: returns a media id and a signed URL. PUT the bytes there with the returned headers, then call complete_media_upload. | `filename`, `mime`, `sizeBytes` |
| `complete_media_upload` | After the PUT succeeded: checks the stored file and makes the media ready to attach. | `mediaId` |
| `get_analytics` | Likes, comments, shares, views, reach, follower growth per account, and top posts for the last 7, 30 or 90 days. | – |

With an all-workspaces key, pass `workspace` (name or id) to any tool that works in one workspace.

When a tool can't do what was asked, the HTTP answer is still 200, with `isError: true` and the reason in `content`. Only a missing or wrong key gives 401.

Example call:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/call",
  "params": {
    "name": "create_post",
    "arguments": {
      "workspace": "Acme Realty",
      "content": "From an AI assistant",
      "platforms": [
        "mastodon"
      ],
      "idempotencyKey": "agent-1"
    }
  }
}
```

The post it returned:

```json
{
  "id": "6b20f31dfc74f87d7d20ea77",
  "status": "draft",
  "content": "From an AI assistant",
  "platformSettings": {},
  "media": [],
  "deliveries": [],
  "channelIds": [
    "6b20f30c7ef355e00ddfdd44"
  ],
  "source": "mcp",
  "createdAt": "2026-12-15T07:58:21.399Z",
  "updatedAt": "2026-12-15T07:58:21.399Z",
  "url": "https://prasaar.site/posts/6b20f31dfc74f87d7d20ea77"
}
```

## Test results

Run on 15 December 2026. 91 of 91 passed.

**How it was tested:** real HTTP requests to a production build with its own empty database. Publishing went to a stand-in Mastodon server, so scheduling, sending, failing and retrying all ran without posting anywhere public.

**Not tested here:**

- The live API with a real key.
- Real posts to LinkedIn, YouTube, Telegram, Bluesky or Mastodon through the API.
- Facebook and Instagram, which wait for Meta's approval.
- Large video uploads.

Times are from the test computer, so live times will differ.

### Info (2 of 2)

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| API index needs no key | `GET /v1` | 200 | 10 ms | Pass |
| OpenAPI file needs no key | `GET /v1/openapi.json` | 200 | 15 ms | Pass |

### Keys (4 of 4)

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| No key | `GET /v1/me` | 401 UNAUTHORIZED | 71 ms | Pass |
| Unknown key | `GET /v1/me` | 401 UNAUTHORIZED | 70 ms | Pass |
| Revoked key | `GET /v1/me` | 401 UNAUTHORIZED | 10 ms | Pass |
| X-Prasaar-Key header instead of Authorization | `GET /v1/me` | 200 | 25 ms | Pass |

### Account (7 of 7)

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| Who am I | `GET /v1/me` | 200 | 27 ms | Pass |
| List workspaces (agency key) | `GET /v1/workspaces` | 200 | 18 ms | Pass |
| List connected accounts | `GET /v1/channels` | 200 | 15 ms | Pass |
| Platform rules | `GET /v1/platforms` | 200 | 12 ms | Pass |
| Pick a client workspace by name | `GET /v1/channels` | 200 | 14 ms | Pass |
| Pick a client workspace with ?workspace= | `GET /v1/me` | 200 | 16 ms | Pass |
| One-workspace key can't reach another workspace | `GET /v1/me` | 404 WORKSPACE_NOT_FOUND | 12 ms | Pass |

### Media (11 of 11)

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| Import a photo from a URL | `POST /v1/media/import` | 201 | 191 ms | Pass |
| Start an upload | `POST /v1/media` | 201 | 21 ms | Pass |
| Finish before the file is sent | `POST /v1/media/{id}/complete` | 409 UPLOAD_MISSING | 13 ms | Pass |
| Finish the upload | `POST /v1/media/{id}/complete` | 200 | 12 ms | Pass |
| File type not allowed | `POST /v1/media` | 400 MEDIA_TYPE_UNSUPPORTED | 20 ms | Pass |
| Video over the Free plan's 100 MB | `POST /v1/media` | 413 MEDIA_TOO_LARGE | 14 ms | Pass |
| Unknown media id | `POST /v1/media/{id}/complete` | 404 NOT_FOUND | 17 ms | Pass |
| Import: the page doesn't exist | `POST /v1/media/import` | 400 MEDIA_FETCH_FAILED | 60 ms | Pass |
| Import: the server can't be reached | `POST /v1/media/import` | 400 MEDIA_FETCH_FAILED | 10319 ms | Pass |
| Import: private address blocked | `POST /v1/media/import` | 400 MEDIA_URL_INVALID | 21 ms | Pass |
| Import: http address refused | `POST /v1/media/import` | 400 MEDIA_URL_INVALID | 15 ms | Pass |

### Posts (40 of 40)

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| Attach a file that isn't uploaded yet | `POST /v1/posts` | 400 MEDIA_NOT_READY | 12 ms | Pass |
| Create a draft | `POST /v1/posts` | 201 | 24 ms | Pass |
| Schedule a post with a photo | `POST /v1/posts` | 201 | 49 ms | Pass |
| Same Idempotency-Key and body: no second post | `POST /v1/posts` | 201 | 20 ms | Pass |
| Same Idempotency-Key, different body | `POST /v1/posts` | 422 IDEMPOTENCY_KEY_REUSED | 16 ms | Pass |
| Queue without posting times | `POST /v1/posts` | 400 QUEUE_NO_SLOTS | 17 ms | Pass |
| Queue into the next free slot | `POST /v1/posts` | 201 | 22 ms | Pass |
| Create with mediaUrls | `POST /v1/posts` | 201 | 147 ms | Pass |
| Publish now, with a first comment | `POST /v1/posts` | 201 | 21 ms | Pass |
| Body isn't JSON | `POST /v1/posts` | 400 INVALID_JSON | 11 ms | Pass |
| Unknown field | `POST /v1/posts` | 400 INVALID_REQUEST | 15 ms | Pass |
| Time without an offset | `POST /v1/posts` | 400 INVALID_REQUEST | 15 ms | Pass |
| Two time options at once | `POST /v1/posts` | 400 AMBIGUOUS_TIME | 17 ms | Pass |
| Time in the past | `POST /v1/posts` | 400 SCHEDULED_TIME_IN_PAST | 17 ms | Pass |
| More than 30 days ahead on Free | `POST /v1/posts` | 400 SCHEDULE_TOO_FAR | 17 ms | Pass |
| Platform not connected | `POST /v1/posts` | 400 CHANNEL_NOT_CONNECTED | 14 ms | Pass |
| No account chosen | `POST /v1/posts` | 400 NO_CHANNELS | 13 ms | Pass |
| Malformed channel id | `POST /v1/posts` | 400 INVALID_ID | 15 ms | Pass |
| Channel from another workspace | `POST /v1/posts` | 400 CHANNEL_NOT_FOUND | 6 ms | Pass |
| Malformed media id | `POST /v1/posts` | 400 MEDIA_NOT_FOUND | 10 ms | Pass |
| Unknown media id | `POST /v1/posts` | 400 MEDIA_NOT_FOUND | 17 ms | Pass |
| Text too long for the platform | `POST /v1/posts` | 422 VALIDATION_FAILED | 15 ms | Pass |
| Viewer can't create posts | `POST /v1/posts` | 403 FORBIDDEN | 14 ms | Pass |
| Get a published post | `GET /v1/posts/{id}` | 200 | 19 ms | Pass |
| List posts | `GET /v1/posts` | 200 | 17 ms | Pass |
| Next page with cursor | `GET /v1/posts` | 200 | 13 ms | Pass |
| Filter by status, platform and dates | `GET /v1/posts` | 200 | 16 ms | Pass |
| Unknown status filter | `GET /v1/posts` | 400 INVALID_REQUEST | 8 ms | Pass |
| Malformed cursor | `GET /v1/posts` | 400 INVALID_REQUEST | 20 ms | Pass |
| Change only the text | `PATCH /v1/posts/{id}` | 200 | 34 ms | Pass |
| Turn a draft into a scheduled post | `PATCH /v1/posts/{id}` | 200 | 27 ms | Pass |
| Edit after publishing | `PATCH /v1/posts/{id}` | 409 POST_NOT_EDITABLE | 22 ms | Pass |
| Delete a post | `DELETE /v1/posts/{id}` | 200 | 15 ms | Pass |
| Get a deleted post | `GET /v1/posts/{id}` | 404 NOT_FOUND | 12 ms | Pass |
| Malformed post id | `GET /v1/posts/abc` | 404 NOT_FOUND | 14 ms | Pass |
| Retry when nothing failed | `POST /v1/posts/{id}/retry` | 409 NOTHING_TO_RETRY | 24 ms | Pass |
| Publish now while the platform refuses | `POST /v1/posts` | 201 | 14 ms | Pass |
| Failed post shows the platform's reason | `GET /v1/posts/{id}` | 200 | 12 ms | Pass |
| Retry the failed post | `POST /v1/posts/{id}/retry` | 200 | 17 ms | Pass |
| Retried post is published | `GET /v1/posts/{id}` | 200 | 13 ms | Pass |

### Analytics (3 of 3)

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| Last 7 days | `GET /v1/analytics` | 200 | 14 ms | Pass |
| Default range is 30 days | `GET /v1/analytics` | 200 | 17 ms | Pass |
| Range that isn't 7, 30 or 90 | `GET /v1/analytics` | 400 INVALID_REQUEST | 12 ms | Pass |

### MCP (22 of 22)

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| initialize | `POST /mcp` | 200 | 17 ms | Pass |
| tools/list | `POST /mcp` | 200 | 15 ms | Pass |
| list_workspaces | `POST /mcp` | 200 | 4 ms | Pass |
| get_account | `POST /mcp` | 200 | 10 ms | Pass |
| list_channels | `POST /mcp` | 200 | 16 ms | Pass |
| get_platform_rules | `POST /mcp` | 200 | 13 ms | Pass |
| create_post | `POST /mcp` | 200 | 24 ms | Pass |
| create_post again with the same idempotencyKey | `POST /mcp` | 200 | 8 ms | Pass |
| list_posts | `POST /mcp` | 200 | 18 ms | Pass |
| get_post | `POST /mcp` | 200 | 22 ms | Pass |
| update_post | `POST /mcp` | 200 | 20 ms | Pass |
| import_media | `POST /mcp` | 200 | 69 ms | Pass |
| create_media_upload | `POST /mcp` | 200 | 18 ms | Pass |
| complete_media_upload | `POST /mcp` | 200 | 10 ms | Pass |
| get_analytics | `POST /mcp` | 200 | 15 ms | Pass |
| create_post with publishNow | `POST /mcp` | 200 | 19 ms | Pass |
| retry_post | `POST /mcp` | 200 | 20 ms | Pass |
| delete_post | `POST /mcp` | 200 | 17 ms | Pass |
| get_post after deleting it | `POST /mcp` | 200 | 9 ms | Pass |
| create_post in a workspace the key can't use | `POST /mcp` | 200 | 13 ms | Pass |
| Unknown tool | `POST /mcp` | 200 | 14 ms | Pass |
| No key | `POST /mcp` | 401 UNAUTHORIZED | 14 ms | Pass |

### Limits (2 of 2)

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| 21st post of the month on Free | `POST /v1/posts` | 402 POST_LIMIT | 12 ms | Pass |
| 301st request in a minute | `GET /v1/platforms` | 429 RATE_LIMITED | 8 ms | Pass |

### Live API without a key (17 of 17)

Checked at `https://api.prasaar.site`. The two public addresses open, and everything else refuses requests without a key.

| Check | Request | Answer | Time | Result |
|---|---|---|---|---|
| API index | `GET /` | 200 | 129 ms | Pass |
| OpenAPI file | `GET /v1/openapi.json` | 200 | 106 ms | Pass |
| Refused without a key | `GET /v1/me` | 401 | 107 ms | Pass |
| Refused without a key | `GET /v1/workspaces` | 401 | 70 ms | Pass |
| Refused without a key | `GET /v1/channels` | 401 | 55 ms | Pass |
| Refused without a key | `GET /v1/platforms` | 401 | 65 ms | Pass |
| Refused without a key | `POST /v1/posts` | 401 | 58 ms | Pass |
| Refused without a key | `GET /v1/posts` | 401 | 68 ms | Pass |
| Refused without a key | `GET /v1/posts/{id}` | 401 | 77 ms | Pass |
| Refused without a key | `PATCH /v1/posts/{id}` | 401 | 57 ms | Pass |
| Refused without a key | `DELETE /v1/posts/{id}` | 401 | 93 ms | Pass |
| Refused without a key | `POST /v1/posts/{id}/retry` | 401 | 65 ms | Pass |
| Refused without a key | `POST /v1/media/import` | 401 | 89 ms | Pass |
| Refused without a key | `POST /v1/media` | 401 | 103 ms | Pass |
| Refused without a key | `POST /v1/media/{id}/complete` | 401 | 58 ms | Pass |
| Refused without a key | `GET /v1/analytics` | 401 | 61 ms | Pass |
| MCP refused without a key | `POST /mcp` | 401 | 113 ms | Pass |

To run this again and refresh this file: `npm run build`, then `npm run api:test`, with `npm run db:dev` running.
