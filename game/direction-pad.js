// A short tap must survive until a simulation step actually consumes it.
// A cancelled contact, in contrast, must disappear immediately.
export function bindDirectionPad(element, listen, emit, canMove) {
  const contacts = new Map();
  function release(code) {
    const contact = contacts.get(code);
    if (!contact) return;
    contacts.delete(code);
    emit({code, on:false});
    if (![...contacts.values()].some(other => other.button === contact.button)) {
      contact.button.setAttribute('aria-pressed', 'false');
    }
  }
  function press(code, button, released = false) {
    if (!canMove()) return;
    release(code);
    contacts.set(code, {button, sampled:false, released});
    button.setAttribute('aria-pressed', 'true');
    emit({code, on:true, direction:button.dataset.direction});
  }
  for (const button of element.querySelectorAll('[data-direction]')) {
    listen(button, 'pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press('pad-' + event.pointerId, button);
    });
    listen(button, 'pointerup', event => {
      const code = 'pad-' + event.pointerId;
      const contact = contacts.get(code);
      if (!contact) return;
      contact.released = true;
      if (contact.sampled) release(code);
    });
    listen(button, 'pointercancel', event => release('pad-' + event.pointerId));
    listen(button, 'lostpointercapture', event => {
      const code = 'pad-' + event.pointerId;
      if (!contacts.get(code)?.released) release(code);
    });
    // Keyboard and assistive-technology activation has no pointerdown.
    listen(button, 'click', event => {
      if (event.detail === 0) press('activate-' + button.dataset.direction, button, true);
    });
  }
  return {
    sampled() {
      for (const [code, contact] of contacts) {
        contact.sampled = true;
        if (contact.released) release(code);
      }
    },
    clear() {
      for (const code of contacts.keys()) release(code);
    }
  };
}
