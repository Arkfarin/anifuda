# AniFuda

AniFuda turns your Anixart profile into a shareable card. One link gives people access to your anime library, ratings, and viewing stats through the **Overview**, **Library**, and **Ratings** tabs.

By default, AniFuda opens the demo profile (`1096819`). To open another profile, enter its numeric Anixart ID.

AniFuda is a static React app built with Vite. It uses [anixapi](https://github.com/Maks1mio/anixapi) 0.4.3 to fetch public data directly from Anixart in your browser. You need an internet connection and access to the Anixart API. You can use AniFuda without an account, API key, database, or backend of your own.

## Development

Use Node.js 22.13 or later with npm. Install the dependencies and start the development server.

```sh
npm ci
npm run dev
```

Run the tests, build the app, and preview the production build locally.

```sh
npm test
npm run build
npm run preview
```

## Search and link previews

The build uses `SITE_URL` as the public URL and falls back to the `homepage` field in `package.json`. Include the full path where you plan to host the app. For example, if you serve AniFuda under `/anifuda/`, build it with the following command.

```sh
SITE_URL=https://example.org/anifuda/ npm run build
```

At build time, Vite adds the page title, description, canonical URL, Open Graph and Twitter Card tags, and JSON-LD to the HTML. It also generates a 1200 × 630 image (`og.png`) using the project name, typeface, and logo. All profile links share the same preview because the browser loads profile data after the page opens.

The sitemap lists only the home page. It excludes individual profiles, widgets, and URLs with appearance settings. After publishing, you can verify the site in Google Search Console and Yandex Webmaster and submit the URL of `sitemap.xml`. Search engines look for `robots.txt` at the root of the domain.

## Links and embeds

| Query string | What it opens |
| --- | --- |
| `?profile=1932711` | A profile by ID |
| `?profile=1932711&lang=en` | The same profile with the English interface |
| `?profile=1096819&view=compact` | A compact widget. Use `view=minimal` for the smaller layout. |

You can also set `theme=dark|light|oled|auto`, `accent=ff5833`, `animated=false`, `transparent=true`, and `branding=false`.

The **Share** menu has four tabs.

- **Link** lets you copy the profile URL or share it via WhatsApp, Telegram, VK, Facebook, or X. Select **More** to open your device’s share menu. If your browser doesn’t support it, you’ll see **Email** instead.
- **Widget** previews the compact or minimal layout and provides an iframe snippet you can paste into your site. The widget loads current data each time it opens.
- **Card** saves a snapshot of the current stats as SVG or PNG. If the image CDN blocks canvas access to the avatar, the card uses the first letter of the username.
- **QR code** links to the profile with the selected language and appearance settings. The PNG includes the username and ID and uses the selected theme and accent color. AniFuda generates the code locally with `uqr`. If the logo would cover an alignment pattern in the center, it moves to the caption. To hide it, turn off **Card logo** under **Appearance**.

## Pinning and comparing profiles

Select **Pin profile** to save a numeric ID in your browser’s `localStorage`. The home page opens the pinned profile whenever the URL omits `profile`. Direct links always open the specified profile, and widgets ignore the pinned ID. Select **Unpin** to restore the demo profile (`1096819`) as the default.

Select **Compare** and enter a second profile ID. When you visit someone else’s profile, AniFuda fills in your pinned ID for you. Both profiles must have public stats and different IDs.

- **Ratings** matches titles by release ID and shows where the two users agree or differ. Each title both users rated starts at 100% and loses 25 percentage points for each star of difference. **Rating similarity** is the average of those scores, rounded to the nearest whole percent. If the users haven’t rated any of the same titles, AniFuda shows a dash.
- **Full library** loads all five lists for each profile on demand. The table shows each user’s status for every shared title. Select **Both completed** to see only titles both users finished.

## Activity and ratings

In **Overview**, switch between the 7-day chart, the 30-day chart, and **Calendar**. The calendar covers the period returned in `watch_dynamics`. Each column represents a week starting on Monday. A dashed outline means there’s no data for that day. A solid gray cell means the user watched zero episodes. Select a day with the mouse or arrow keys to see its date and episode count.

Once all pages have loaded, **Ratings** shows the average rating and the distribution of ratings from one to five stars. Select a row in the chart to filter titles by rating. Select **All ratings** to clear the filter.

AniFuda loads large lists one page at a time for library comparisons and rating analysis. Switching sections cancels pending requests. Loaded pages stay in memory only while the profile is open. If a request fails, select **Retry** to resume from the last successful page.

## Recently watched

**COMPLETED** means the profile owner marked a title as **Completed**. If Anixart omits the status from the watch history, AniFuda checks the title’s ID against the profile’s public lists.

For other titles, **JUST WATCHED** appears for the first five minutes. The label then shows the elapsed time in whole minutes, hours, or days. After one calendar month, it changes to **A long time ago**. If the next month has no matching date, the cutoff falls on its last day at the same UTC time. Labels update automatically.

Below the timestamp, AniFuda shows the last episode watched using `last_view_episode.name`. If the name is missing, it uses the episode’s `position` when that value is positive. It hides the episode line for movies, entries labeled “Watch online,” and titles marked **COMPLETED**.

## Media

The profile banner comes from the profile’s public channel. If the response contains only the channel ID, AniFuda fetches the channel details separately. If the channel has no banner, AniFuda uses the theme background when available. Avatars and posters load from an Anixart mirror, with the original URL as a fallback.

Profiles and widgets display the static image from `badge.image_preview_url`. If an older API response lacks a preview, AniFuda uses another available image for the same badge. The browser retrieves the URL when it loads the profile, so new and updated badges appear without a rebuild or redeployment.

Interface icons come from Radix Icons and Simple Icons. Images and badges belong to their respective rights holders.

AniFuda is an independent project. It is not affiliated with Anixart or its developers, SwiftSoft Team. [Source code](https://github.com/arkfarin/anifuda)
