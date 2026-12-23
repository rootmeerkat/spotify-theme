# Drift

A glass Spotify theme for [Spicetify](https://spicetify.app). One big screen, no side panels, and a floating pill player.

- Artist photo, album art or your own image as the background
- Library, queue and lyrics open full screen
- Accent color matches the album art
- Scales with the window and works in fullscreen
- Settings menu for glass, colors, size and the player

## Install

You don't need Spicetify already, step 2 installs it.

### 1. Get Spotify ready

Install Spotify from [spotify.com/download](https://www.spotify.com/download), log in, and leave it open for at least a minute.

On Windows, if you have the Microsoft Store version, uninstall it first and use the one from the website.

### 2. Install Spicetify

**Windows** - open PowerShell (normal, not as admin) and run:

```powershell
iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex
```

**macOS / Linux** - open a terminal and run:

```sh
curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh
```

If it asks about installing Marketplace, that's optional. Close the terminal and open a new one when it's done.

### 3. Add the theme

1. On this page click **Code > Download ZIP** and extract it.
2. Rename the folder that has `user.css` in it to `Drift`.
3. Move it into your Spicetify themes folder (create `Themes` if it's not there):
   - Windows: `%appdata%\spicetify\Themes`
   - macOS / Linux: `~/.config/spicetify/Themes`

You should end up with `Themes/Drift/user.css`.

### 4. Turn it on

```
spicetify config current_theme Drift color_scheme Base inject_css 1 inject_theme_js 1 replace_colors 1
spicetify backup apply
```

Spotify restarts with the theme on. If it says you already have a backup, run `spicetify apply` instead.

## Settings

Click the sliders icon at the top right, next to the bell.

## After a Spotify update

If the theme disappears, run:

```
spicetify backup apply
```

## Remove it

```
spicetify restore
```

This puts normal Spotify back. If everything looks too big or small after, press `Ctrl` and `0` in Spotify.

## Good to know

- Made and tested on Windows with Spotify 1.3.14 and Spicetify 2.46.7. macOS and Linux are untested.
- A few things expect Spotify to be in English.
