# ScriptBlox API | Scripts Documentation

Complete reference for integrating the ScriptBlox Scripts API into an application or Roblox script hub.

**Official API:** `https://scriptblox.com`

**Documentation:** https://docs.scriptblox.com

---

## Table of Contents

1. [Overview](#overview)
2. [Base URL](#base-url)
3. [Fetch Scripts](#1-fetch-scripts)
4. [Fetch Individual Scripts](#2-fetch-individual-scripts)
5. [Search Scripts](#3-search-scripts)
6. [Trending Scripts](#4-trending-scripts)
7. [Response Structures](#response-structures)
8. [Error Handling](#error-handling)
9. [Pagination](#pagination)
10. [Integration Guidelines](#integration-guidelines)

---

## Overview

ScriptBlox provides four main endpoints for accessing its public script catalogue.

| Endpoint | Purpose |
|---|---|
| `/api/script/fetch` | Retrieve recent scripts and filtered catalogue results |
| `/api/script/:script` | Retrieve details about a specific script |
| `/api/script/raw/:script` | Retrieve the raw content of a specific script |
| `/api/script/search` | Search scripts using a query and filters |
| `/api/script/trending` | Retrieve currently trending scripts |

All endpoints use HTTP GET requests.

The API returns JSON responses for catalogue, search and individual-script details. The raw-script endpoint returns the raw script content.

---

## Base URL

```text
https://scriptblox.com
```

All API requests should use this base URL.

---

# 1. Fetch Scripts

Retrieve scripts from the ScriptBlox catalogue.

This endpoint is intended for displaying recent scripts on a home page or retrieving scripts using specific filters.

### API Endpoint

```http
GET https://scriptblox.com/api/script/fetch
```

### Query Parameters

All parameters are optional.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `page` | number | `1` | Page number used for pagination |
| `max` | number | `20` | Maximum number of scripts per request. Any positive number up to 20 |
| `exclude` | string | None | Exclude a specific script using its valid script ID |
| `mode` | string | None | Script type: `free` or `paid` |
| `patched` | number | None | Whether the script is patched: `1` or `0` |
| `key` | number | None | Whether the script requires a key: `1` or `0` |
| `universal` | number | None | Whether the script is universal: `1` or `0` |
| `verified` | number | None | Whether the script is verified: `1` or `0` |
| `sortBy` | string | `updatedAt` | Sorting criteria |
| `order` | string | `desc` | Sort direction: `asc` or `desc` |
| `owner` | string | None | Filter by the owner's username |
| `placeId` | number | None | Filter by Roblox game PlaceId |

### Available Sorting Options

The `sortBy` parameter supports:

- `views`
- `likeCount`
- `createdAt`
- `updatedAt`
- `dislikeCount`

The `order` parameter supports:

- `asc`: Ascending order.
- `desc`: Descending order.

### Examples

**Fetch the latest scripts:**

```http
GET /api/script/fetch
```

**Fetch free scripts:**

```http
GET /api/script/fetch?mode=free
```

**Fetch paid scripts:**

```http
GET /api/script/fetch?mode=paid
```

**Fetch verified scripts:**

```http
GET /api/script/fetch?verified=1
```

**Fetch scripts without a key system:**

```http
GET /api/script/fetch?key=0
```

**Fetch universal scripts:**

```http
GET /api/script/fetch?universal=1
```

**Fetch scripts for a specific game:**

```http
GET /api/script/fetch?placeId=920587237
```

**Fetch scripts sorted by views:**

```http
GET /api/script/fetch?sortBy=views&order=desc
```

**Fetch the next page:**

```http
GET /api/script/fetch?page=2&max=20
```

**Combine multiple filters:**

```http
GET /api/script/fetch?mode=free&verified=1&patched=0&key=0&sortBy=views&order=desc
```

### Response Structure

```json
{
  "result": {
    "totalPages": 10,
    "nextPage": 2,
    "max": 20,
    "scripts": [
      {
        "_id": "string",
        "title": "string",
        "game": {
          "_id": "string",
          "name": "string",
          "imageUrl": "string"
        },
        "slug": "string",
        "verified": true,
        "key": false,
        "views": 1000,
        "scriptType": "string",
        "isUniversal": false,
        "isPatched": false,
        "image": "string",
        "createdAt": "string",
        "script": "string"
      }
    ]
  }
}
```

### Script Object Fields

| Field | Type | Description |
|---|---|---|
| `_id` | string | Unique script identifier |
| `title` | string | Script title |
| `game._id` | string | Game identifier |
| `game.name` | string | Roblox game name |
| `game.imageUrl` | string | Game thumbnail URL |
| `slug` | string | Script slug |
| `verified` | boolean | Whether the script is verified |
| `key` | boolean | Whether the script requires a key |
| `views` | number | Number of views |
| `scriptType` | string | Script type |
| `isUniversal` | boolean | Whether the script is universal |
| `isPatched` | boolean | Whether the script is patched |
| `image` | string | Script image URL |
| `createdAt` | string | Script creation date |
| `script` | string | Script content |

---

# 2. Fetch Individual Scripts

Retrieve detailed information about one specific script.

This endpoint is useful when a user selects a script from the catalogue and the application needs to display its complete information.

ScriptBlox provides two separate endpoints:

1. Retrieve the script details.
2. Retrieve only the raw script content.

### API Endpoints

**Script details:**

```http
GET https://scriptblox.com/api/script/:script
```

**Raw script:**

```http
GET https://scriptblox.com/api/script/raw/:script
```

### Parameters

Both endpoints require the same route parameter.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `script` | string | Yes | Script identifier |

The identifier must be provided at the end of the API path.

### Examples

**Retrieve script information:**

```http
GET /api/script/65f123456789abcdef123456
```

**Retrieve raw script content:**

```http
GET /api/script/raw/65f123456789abcdef123456
```

### Script Details Response

The details endpoint returns an object containing the following information:

```json
{
  "script": {
    "_id": "string",
    "title": "string",
    "game": {
      "_id": "string",
      "gameId": 123456789,
      "name": "string",
      "imageUrl": "string"
    },
    "features": "string",
    "tags": [
      "string"
    ],
    "script": "string",
    "owner": {
      "_id": "string",
      "username": "string",
      "verified": true,
      "profilePicture": "string",
      "status": "string"
    },
    "image": "string",
    "slug": "string",
    "verified": true,
    "keyLink": "string",
    "views": 1000,
    "scriptType": "string",
    "isUniversal": false,
    "isPatched": false,
    "visibility": "string",
    "createdAt": "string",
    "likeCount": 100,
    "dislikeCount": 10,
    "liked": false,
    "disliked": false,
    "isFav": false
  }
}
```

### Script Details Fields

| Field | Type | Description |
|---|---|---|
| `_id` | string | Unique script identifier |
| `title` | string | Script title |
| `game._id` | string | Internal game identifier |
| `game.gameId` | number | Roblox game identifier |
| `game.name` | string | Roblox game name |
| `game.imageUrl` | string | Game thumbnail URL |
| `features` | string | Script features |
| `tags` | string[] | Script tags |
| `script` | string | Script content |
| `owner._id` | string | Owner identifier |
| `owner.username` | string | Owner username |
| `owner.verified` | boolean | Whether the owner is verified |
| `owner.profilePicture` | string | Owner profile picture URL |
| `owner.status` | string | Owner status |
| `image` | string | Script image URL |
| `slug` | string | Script slug |
| `verified` | boolean | Whether the script is verified |
| `keyLink` | string | Key system URL |
| `views` | number | Number of views |
| `scriptType` | string | Script type |
| `isUniversal` | boolean | Whether the script is universal |
| `isPatched` | boolean | Whether the script is patched |
| `visibility` | string | Script visibility |
| `createdAt` | string | Script creation date |
| `likeCount` | number | Number of likes |
| `dislikeCount` | number | Number of dislikes |
| `liked` | boolean | Whether the script is marked as liked |
| `disliked` | boolean | Whether the script is marked as disliked |
| `isFav` | boolean | Whether the script is marked as a favorite |

### Raw Script Response

The raw endpoint returns the raw script content directly.

It is intended for applications that only need the script itself rather than its metadata.

The documentation does not specify a JSON wrapper or additional fields for this response.

---

# 3. Search Scripts

Search through the ScriptBlox catalogue using a text query and optional filters.

Unlike the Fetch endpoint, the Search endpoint requires a search query.

### API Endpoint

```http
GET https://scriptblox.com/api/script/search
```

### Query Parameters

| Parameter | Type | Default | Required | Description |
|---|---|---|---|---|
| `q` | string | None | Yes | Search query |
| `page` | number | `1` | No | Page number |
| `max` | number | `20` | No | Maximum number of results, up to 20 |
| `mode` | string | None | No | `free` or `paid` |
| `patched` | number | None | No | Patched status: `1` or `0` |
| `key` | number | None | No | Key system status: `1` or `0` |
| `universal` | number | None | No | Universal status: `1` or `0` |
| `verified` | number | None | No | Verification status: `1` or `0` |
| `sortBy` | string | `updatedAt` | No | Sorting criteria |
| `order` | string | `desc` | No | `asc` or `desc` |
| `strict` | boolean | `true` | No | Enable or disable strict searching |
| `owner` | string | None | No | Filter by owner username |
| `placeId` | number | None | No | Filter by Roblox game PlaceId |

### Available Sorting Options

The `sortBy` parameter supports:

- `views`
- `likeCount`
- `createdAt`
- `updatedAt`
- `dislikeCount`
- `accuracy`

The `order` parameter supports:

- `asc`: Ascending order.
- `desc`: Descending order.

### Strict Search

The `strict` parameter controls whether strict searching is enabled.

| Value | Description |
|---|---|
| `true` | Strict search enabled (default) |
| `false` | Strict search disabled |

### Examples

**Search for admin scripts:**

```http
GET /api/script/search?q=admin
```

**Search for a specific game:**

```http
GET /api/script/search?q=blox+fruits
```

**Search for free scripts:**

```http
GET /api/script/search?q=admin&mode=free
```

**Search for verified scripts:**

```http
GET /api/script/search?q=admin&verified=1
```

**Search without a key system:**

```http
GET /api/script/search?q=admin&key=0
```

**Search for scripts with strict search disabled:**

```http
GET /api/script/search?q=admin&strict=false
```

**Search and sort by popularity:**

```http
GET /api/script/search?q=admin&sortBy=views&order=desc
```

**Search using multiple filters:**

```http
GET /api/script/search?q=admin&mode=free&verified=1&patched=0&key=0&sortBy=views&order=desc
```

### Response Structure

```json
{
  "result": {
    "totalPages": 10,
    "scripts": [
      {
        "_id": "string",
        "title": "string",
        "game": {
          "_id": "string",
          "name": "string",
          "imageUrl": "string"
        },
        "slug": "string",
        "verified": true,
        "key": false,
        "views": 1000,
        "scriptType": "string",
        "isUniversal": false,
        "isPatched": false,
        "createdAt": "string",
        "updatedAt": "string",
        "image": "string",
        "script": "string",
        "matched": [
          "string"
        ]
      }
    ]
  }
}
```

### Search Result Fields

| Field | Type | Description |
|---|---|---|
| `_id` | string | Unique script identifier |
| `title` | string | Script title |
| `game._id` | string | Internal game identifier |
| `game.name` | string | Roblox game name |
| `game.imageUrl` | string | Game thumbnail URL |
| `slug` | string | Script slug |
| `verified` | boolean | Whether the script is verified |
| `key` | boolean | Whether the script requires a key |
| `views` | number | Number of views |
| `scriptType` | string | Script type |
| `isUniversal` | boolean | Whether the script is universal |
| `isPatched` | boolean | Whether the script is patched |
| `createdAt` | string | Script creation date |
| `updatedAt` | string | Last update date |
| `image` | string | Script image URL |
| `script` | string | Script content |
| `matched` | string[] | Matched search terms |

---

# 4. Trending Scripts

Retrieve scripts that are currently trending on ScriptBlox.

The Trending endpoint returns a targeted list of scripts that have received the most interactions from the community.

Unlike Fetch and Search, this endpoint does not accept any parameters.

### API Endpoint

```http
GET https://scriptblox.com/api/script/trending
```

### Parameters

No parameters are required or supported according to the documentation.

### Example

```http
GET /api/script/trending
```

### Response Structure

```json
{
  "result": {
    "max": 20,
    "scripts": [
      {
        "_id": "string",
        "title": "string",
        "game": {
          "_id": "string",
          "name": "string",
          "imageUrl": "string"
        },
        "slug": "string",
        "verified": true,
        "key": false,
        "views": 1000,
        "scriptType": "string",
        "isPatched": false,
        "isUniversal": false,
        "createdAt": "string",
        "image": "string"
      }
    ]
  }
}
```

### Trending Script Fields

| Field | Type | Description |
|---|---|---|
| `_id` | string | Unique script identifier |
| `title` | string | Script title |
| `game._id` | string | Internal game identifier |
| `game.name` | string | Roblox game name |
| `game.imageUrl` | string | Game thumbnail URL |
| `slug` | string | Script slug |
| `verified` | boolean | Whether the script is verified |
| `key` | boolean | Whether the script requires a key |
| `views` | number | Number of views |
| `scriptType` | string | Script type |
| `isPatched` | boolean | Whether the script is patched |
| `isUniversal` | boolean | Whether the script is universal |
| `createdAt` | string | Script creation date |
| `image` | string | Script image URL |

---

# Response Structures

The API uses different response structures depending on the endpoint.

### Fetch

```json
{
  "result": {
    "totalPages": 10,
    "nextPage": 2,
    "max": 20,
    "scripts": []
  }
}
```

### Search

```json
{
  "result": {
    "totalPages": 10,
    "scripts": []
  }
}
```

### Trending

```json
{
  "result": {
    "max": 20,
    "scripts": []
  }
}
```

### Individual Script

```json
{
  "script": {}
}
```

### Error Response

All documented endpoints use the following error response structure:

```json
{
  "message": "string"
}
```

Always check whether the response contains an error before attempting to access its expected properties.

---

# Error Handling

Requests can fail due to network errors, invalid URLs, or API errors.

A robust implementation should handle:

- Network connection failures.
- HTTP errors.
- Invalid JSON responses.
- Missing or invalid script identifiers.
- Empty search results.
- Missing optional fields.
- Unexpected response structures.

### JavaScript Example

```javascript
async function requestScriptBlox(endpoint) {
    try {
        const response = await fetch(
            `https://scriptblox.com${endpoint}`
        );

        if (!response.ok) {
            throw new Error(
                `HTTP error: ${response.status}`
            );
        }

        const data = await response.json();

        if (data.message) {
            throw new Error(data.message);
        }

        return data;
    } catch (error) {
        console.error(
            "ScriptBlox API error:",
            error.message
        );

        return null;
    }
}
```

### Usage

```javascript
const data = await requestScriptBlox(
    "/api/script/fetch"
);

if (data) {
    console.log(data.result.scripts);
}
```

---

# Pagination

Both Fetch and Search support pagination.

The `page` parameter determines which page of results should be retrieved.

The default page is `1`.

The maximum number of scripts returned per request is controlled by `max`, which defaults to `20`.

### Example

First request:

```http
GET /api/script/fetch?page=1&max=20
```

Second request:

```http
GET /api/script/fetch?page=2&max=20
```

Third request:

```http
GET /api/script/fetch?page=3&max=20
```

### Pagination Fields

The Fetch endpoint provides:

- `totalPages`: Total number of available pages.
- `nextPage`: Next page number.
- `max`: Maximum number of results per request.

The Search endpoint provides `totalPages`.

Use the returned pagination information instead of assuming that another page always exists.

Trending does not document pagination parameters.

---

# Integration Guidelines

The following guidelines are recommended when integrating ScriptBlox into an application.

### 1. Home Page

Use:

```http
GET /api/script/fetch
```

Display the returned scripts as individual cards.

Useful information to display:

- Script title.
- Game name.
- Game thumbnail.
- Script image.
- Verification status.
- Key system status.
- View count.
- Script type.
- Patched status.

### 2. Search Page

Use:

```http
GET /api/script/search?q=QUERY
```

Implement:

- Search input.
- Search results.
- Free / Paid filters.
- Verified filter.
- Key system filter.
- Universal filter.
- Patched filter.
- Sorting options.
- Pagination.

Encode user-provided search queries correctly when constructing request URLs.

### 3. Trending Page

Use:

```http
GET /api/script/trending
```

Display the returned scripts in a dedicated Trending section.

### 4. Script Details Page

When a user selects a script, use:

```http
GET /api/script/:script
```

Use the returned information to display:

- Script title.
- Game information.
- Owner information.
- Description / features.
- Tags.
- Script image.
- Verification status.
- Views.
- Likes and dislikes.
- Key link.
- Script type.
- Patched status.

### 5. Raw Script Retrieval

When the user requests the actual script content, use:

```http
GET /api/script/raw/:script
```

Keep raw script retrieval separate from metadata retrieval.

Display the returned content in a code viewer with appropriate syntax highlighting.

Treat retrieved scripts as untrusted content. Do not execute them automatically when displaying or loading a script.

---

## Endpoint Reference

| Feature | HTTP Method | Endpoint |
|---|---|---|
| Fetch scripts | GET | `/api/script/fetch` |
| Fetch script details | GET | `/api/script/:script` |
| Fetch raw script | GET | `/api/script/raw/:script` |
| Search scripts | GET | `/api/script/search` |
| Trending scripts | GET | `/api/script/trending` |

## Official Documentation

- Fetch scripts: https://docs.scriptblox.com/docs/scripts/fetch
- Fetch individual scripts: https://docs.scriptblox.com/docs/scripts/individual
- Search scripts: https://docs.scriptblox.com/docs/scripts/search
- Trending: https://docs.scriptblox.com/docs/scripts/trending

---

**End of ScriptBlox Scripts API Documentation.**