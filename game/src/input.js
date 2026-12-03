// Neon Coast Rush — keyboard input.
// Tracks which keys are held and turns them into steering, pedals and boost.

export class Input {
  constructor() {
    this.left = false;
    this.right = false;
    this.up = false;
    this.down = false;
    this.boost = false;
    this.pressedEnter = false;
    this.pressedMute = false;
    this._onKeyDown = (event) => this._handle(event, true);
    this._onKeyUp = (event) => this._handle(event, false);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  _handle(event, down) {
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.left = down;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.right = down;
        break;
      case 'ArrowUp':
      case 'KeyW':
        this.up = down;
        break;
      case 'ArrowDown':
      case 'KeyS':
        this.down = down;
        break;
      case 'Space':
        this.boost = down;
        break;
      case 'Enter':
        if (down) this.pressedEnter = true;
        break;
      case 'KeyM':
        if (down) this.pressedMute = true;
        break;
      default:
        return;
    }
    // Keep the page from scrolling while the player drives.
    event.preventDefault();
  }

  /** -1 for full left, +1 for full right, 0 when neither or both are held. */
  steerDirection() {
    return (this.right ? 1 : 0) - (this.left ? 1 : 0);
  }

  /** Consumes the Enter press so one tap starts exactly one thing. */
  takeEnter() {
    const was = this.pressedEnter;
    this.pressedEnter = false;
    return was;
  }

  /** Consumes the M press so one tap toggles mute exactly once. */
  takeMute() {
    const was = this.pressedMute;
    this.pressedMute = false;
    return was;
  }
}
