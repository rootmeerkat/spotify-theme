# Drift

A glass Spotify theme. One big screen, no side panels, and a floating pill player.

- Artist photo, album art or your own image as the background
- Library, queue and lyrics open full screen
- Accent color matches the album art
- Scales with the window and works in fullscreen

## Install

You need Spotify for Windows from [spotify.com/download](https://www.spotify.com/download) (not the Microsoft Store version), logged in. Then open PowerShell and paste this:

```powershell
iwr -useb https://raw.githubusercontent.com/rootmeerkat/spotify-theme/main/install.ps1 | iex
```

It installs [Spicetify](https://spicetify.app) if you don't have it, adds Drift, makes it your theme and restarts Spotify.

Use a normal PowerShell window, not an admin one.

## Settings

Click the sliders icon at the top right, next to the bell.

## Update

Run the install command again. Do the same if a Spotify update removes the theme.

## Remove

```powershell
spicetify restore
```

If Spotify looks too big or small after, press `Ctrl` and `0`.

## Good to know

- Windows only. Made with Spotify 1.3.14 and Spicetify 2.46.7.
- A few things expect Spotify to be in English.
