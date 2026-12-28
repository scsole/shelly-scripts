/**
 * Toggle a light on a single press, and dim it on a press and hold.
 * Optionally go to a preset brightness on a double press.
 * Triple presses are ignored.
 *
 * @author  Sebastian Sole
 * @version 1.0.1
 */

let CONFIG = {
  buttonId: 0, // button to watch (IDs start at 0)
  lightId: 0,  // light to control (IDs start at 0)

  // Maximum time between releasing one press and starting the next.
  // A smaller value makes the toggle more responsive, but the trade-off is
  // usability: slower double presses are treated as two single presses.
  pressWindowMs: 200,

  // A button held longer than this starts dimming. A smaller value starts
  // dimming sooner, but a slow press is more likely to dim than toggle.
  maxPressMs: 500,

  enableDoublePressPreset: true, // false ignores double presses
  presetBrightness: 100,         // level set by a double press

  fadeRate: 5,        // dimming speed, from 1 (slowest) to 5 (fastest)
  dimThreshold: 40,   // after turn on: at or above this dim down, else up
  minBrightness: 1,   // starting level when holding while the light is off
  maxBrightness: 100
};

let BUTTON_COMPONENT = "input:" + CONFIG.buttonId;
let LIGHT_COMPONENT = "light:" + CONFIG.lightId;

let pressWindowTimer = null; // running while waiting for another press
let pressCount = 0;          // presses in the current sequence
let holdTimer = null;        // running while the press is still short
let isDimming = false;
let dimUp = false;           // direction of the current dimming action
let nextDimUp = null;        // null means decide from the brightness
let isLightOn = false;       // last known output state

// Report failed calls in the script console
function logError(result, errorCode, errorMessage, action) {
  if (errorCode !== 0) {
    print(action, "failed:", errorCode, errorMessage);
  }
}

function callLight(method, params, action) {
  params.id = CONFIG.lightId;
  Shelly.call("Light." + method, params, logError, action);
}

function chooseDirection(brightness) {
  // Never try to dim past either end
  if (brightness >= CONFIG.maxBrightness) return false;
  if (brightness <= CONFIG.minBrightness) return true;

  if (nextDimUp !== null) return nextDimUp;
  return brightness < CONFIG.dimThreshold;
}

function dim() {
  callLight(dimUp ? "DimUp" : "DimDown", { fade_rate: CONFIG.fadeRate }, "Dim");
}

// The light was off: start dimming up once it is on at minimum brightness
function onTurnedOnForDimming(result, errorCode, errorMessage) {
  logError(result, errorCode, errorMessage, "Turn on");
  if (errorCode !== 0) {
    isLightOn = false;
  } else if (isDimming) {
    dim();
  }
}

function startDimming() {
  holdTimer = null;
  pressCount = 0; // a hold cancels any earlier taps
  isDimming = true;

  let status = Shelly.getComponentStatus(LIGHT_COMPONENT);

  if (!status.output) {
    dimUp = true;
    isLightOn = true; // this dim is the first one, so keep alternating
    Shelly.call(
      "Light.Set",
      { id: CONFIG.lightId, on: true, brightness: CONFIG.minBrightness },
      onTurnedOnForDimming
    );
    return;
  }

  dimUp = chooseDirection(status.brightness);
  dim();
}

function stopDimming() {
  isDimming = false;
  nextDimUp = !dimUp; // go the other way next time
  callLight("DimStop", {}, "Stop dimming");
}

function goToPreset() {
  callLight("Set", { on: true, brightness: CONFIG.presetBrightness }, "Go to preset");
}

// No further press arrived in time, so act on the completed sequence
function endPressSequence() {
  pressWindowTimer = null;

  if (pressCount === 1) {
    callLight("Toggle", {}, "Toggle light");
  } else if (pressCount === 2 && CONFIG.enableDoublePressPreset) {
    goToPreset();
  }
  pressCount = 0;
}

function handlePress() {
  if (pressWindowTimer !== null) {
    Timer.clear(pressWindowTimer);
    pressWindowTimer = null;
  }
  if (holdTimer !== null) Timer.clear(holdTimer);

  holdTimer = Timer.set(CONFIG.maxPressMs, false, startDimming);
}

function handleRelease() {
  if (isDimming) {
    stopDimming();
    return;
  }
  if (holdTimer === null) return; // no matching press

  Timer.clear(holdTimer);
  holdTimer = null;

  pressCount++;
  pressWindowTimer = Timer.set(CONFIG.pressWindowMs, false, endPressSequence);
}

function handleEvent(event) {
  if (event.component !== BUTTON_COMPONENT) return;

  if (event.info.event === "btn_down") {
    handlePress();
  } else if (event.info.event === "btn_up") {
    handleRelease();
  }
}

// Only a change from off to on, from any source, brings back the threshold
// rule. Repeated "on" reports, such as after dimming, keep the alternation.
function handleStatus(status) {
  if (status.component !== LIGHT_COMPONENT) return;

  let output = status.delta.output;
  if (typeof output !== "boolean") return;

  if (output && !isLightOn) nextDimUp = null;
  isLightOn = output;
}

// Set the input to button mode and detach the light from it
function init() {
  Shelly.call(
    "Input.SetConfig",
    { id: CONFIG.buttonId, config: { type: "button" } },
    logError,
    "Configure button"
  );
  callLight("SetConfig", { config: { in_mode: "detached" } }, "Configure light");

  isLightOn = Shelly.getComponentStatus(LIGHT_COMPONENT).output;

  Shelly.addEventHandler(handleEvent);
  Shelly.addStatusHandler(handleStatus);
}

init();