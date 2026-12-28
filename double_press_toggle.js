/**
 * Toggle a switch on a double press.
 * Single, triple and long presses are ignored.
 *
 * @author  Sebastian Sole
 * @version 1.0.0
 */

let CONFIG = {
  buttonId: 0, // button to watch (IDs start at 0)
  switchId: 0, // switch to toggle (IDs start at 0)

  // Maximum time between releasing one press and starting the next.
  // A smaller value makes the script more responsive, as it accepts only
  // quicker presses, but the trade-off is usability: a double press becomes
  // harder to perform, especially for people who press more slowly.
  pressWindowMs: 200,

  // A button held longer than this is a long press, which is ignored
  maxPressMs: 500
};

let BUTTON_COMPONENT = "input:" + CONFIG.buttonId;

let pressWindowTimer = null; // running while waiting for another press
let pressCount = 0; // presses in the current sequence
let holdTimer = null; // running while the press is still short enough
let isLongPress = false;

// Report failed calls in the script console
function logError(result, errorCode, errorMessage, action) {
  if (errorCode !== 0) {
    print(action, "failed:", errorCode, errorMessage);
  }
}

function toggleSwitch() {
  Shelly.call("Switch.Toggle", { id: CONFIG.switchId }, logError, "Toggle switch");
}

// No further press arrived in time, so act on the completed sequence.
// Only exactly two presses toggle; single, triple or more are ignored.
function endPressSequence() {
  pressWindowTimer = null;

  if (pressCount === 2) toggleSwitch();
  pressCount = 0;
}

function markLongPress() {
  holdTimer = null;
  isLongPress = true;
}

function handlePress() {
  isLongPress = false;
  if (holdTimer !== null) Timer.clear(holdTimer);
  holdTimer = Timer.set(CONFIG.maxPressMs, false, markLongPress);

  if (pressWindowTimer === null) return; // this is a first press

  // Keep the sequence open while the button is down
  Timer.clear(pressWindowTimer);
  pressWindowTimer = null;
}

function handleRelease() {
  if (holdTimer !== null) {
    Timer.clear(holdTimer);
    holdTimer = null;
  }

  // A long press cancels the whole sequence
  if (isLongPress) {
    isLongPress = false;
    pressCount = 0;
    return;
  }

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

// Set the input to button mode and detach the switch from it
function init() {
  Shelly.call(
    "Input.SetConfig",
    { id: CONFIG.buttonId, config: { type: "button" } },
    logError,
    "Configure button"
  );
  Shelly.call(
    "Switch.SetConfig",
    { id: CONFIG.switchId, config: { in_mode: "detached" } },
    logError,
    "Configure switch"
  );
  Shelly.addEventHandler(handleEvent);
}

init();