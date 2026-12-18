# Home Assistant add-on

Runs Office Games as a local Home Assistant add-on. The Supervisor builds the image on the Home Assistant
machine (amd64 or aarch64) from a self-contained folder.

## 1. Build the add-on folder

```bash
homeassistant/build-addon.sh
```

This creates `dist/ha-addon/office_games` with the project sources, the add-on `config.yaml`, `DOCS.md`
and a `Dockerfile` (the project `Dockerfile` plus [office_games/Dockerfile.addon](office_games/Dockerfile.addon)).
The add-on version is taken from the root `package.json`.

With the Home Assistant `addons` share mounted (Samba add-on), write straight into it:

```bash
homeassistant/build-addon.sh /Volumes/addons
```

## 2. Install

1. Copy `office_games` into the `/addons` folder of Home Assistant (Samba or SSH add-on), unless step 1
   already wrote it there.
2. Settings > Add-ons > Add-on store > ⋮ > **Check for updates**. "Office Games" shows up under
   **Local add-ons**.
3. Install it (the first build takes a few minutes), open **Configuration** and set `host_password`
   and `public_url` (e.g. `http://192.168.1.20:3000`, the Home Assistant LAN address).
4. Start it. **Open web UI** goes to `/host`.

## Update

Bump `version` in the root `package.json`, run the build script again, copy the folder and press
**Update** (or **Rebuild** when the version stayed the same).

## Files

| File                            | Purpose                                                              |
| ------------------------------- | -------------------------------------------------------------------- |
| `office_games/config.yaml`      | Add-on manifest: port 3000, options, watchdog on `/api/health`       |
| `office_games/run.sh`           | Entry point: maps `/data/options.json` to environment variables      |
| `office_games/Dockerfile.addon` | Appended to the project `Dockerfile`: runs as root, sets entry point |
| `office_games/DOCS.md`          | Documentation shown in the Home Assistant UI                         |
| `build-addon.sh`                | Assembles the add-on folder                                          |

The database is stored in the add-on config folder (`/addon_configs/<id>_office_games`, mounted as `/config`
in the add-on) and is part of Home Assistant backups. Versions before 0.5.0 kept it in `/data`; the first
start moves it over (the old files stay next to `options.json` as `*.migrated`).
