# Shelly Scripts

Collection of scripts for Shelly Devices

## Design

- **Standalone first:** core device functions should always work, even when the network or control system is unavailable.
- **Fast response:** all scripts default to short input windows. This can make multi-press actions harder to perform, so the timings are configurable.
- **Do very little:** the scripts only handle essential local control. More advanced integrations and press combinations are left to a dedicated control system.

## Scripts

| Script | Action | Purpose |
| --- | --- | --- |
| `single-press-toggle.js` | Single press toggles a switch | Local switching alongside control system multi-press handling |
| `double-press-toggle.js` | Double press toggles a switch | Local switching alongside control system multi-press handling |
| `one-button-dimming.js` | Press toggles, hold dims, optional double press preset | Standard dimming with a shorter toggle delay |

## Installation

1. In the device's web interface or Shelly Cloud, open **Scripts** and create a new script.
2. Paste in the script and, optionally, adjust the settings in `CONFIG` at the top.
3. Save, start it and enable **Run on startup**.

> [!NOTE]
> The scripts set the input to button mode and detach it from the output. These settings remain after a script is stopped or deleted.
