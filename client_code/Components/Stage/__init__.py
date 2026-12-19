import json

from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import StageTemplate


class Stage(StageTemplate):
    """The live camera with effects: wraps the JavaScript engine (theme/assets/pb-booth.js, PB.booth).

    stage.mount(caption, theme, small)   starts the engine (call after the page is on screen); asks for the camera
    stage.api                            the engine's controls (shoot, setEffect, setFormat, next, flip, done ...)
    Events: x_state(data), x_result(data), x_effect(effect). The engine stops itself when the stage leaves the page."""

    def __init__(self, **properties):
        self.api = None
        super().__init__(**properties)

    def mount(self, caption="", theme="classic", small=""):
        self.unmount()
        hooks = window.Object()
        hooks.state = self._state
        hooks.result = self._result
        hooks.effect = self._effect
        opts = window.Object()
        opts.caption = caption
        opts.theme = theme
        opts.small = small
        self.api = window.PB.booth(self.dom_nodes["host"], opts, hooks)
        return self.api

    def unmount(self):
        if self.api is not None:
            self.api.destroy()
            self.api = None

    def _state(self, text):
        self.raise_event("x_state", data=json.loads(text))

    def _result(self, text):
        self.raise_event("x_result", data=json.loads(text))

    def _effect(self, effect_id):
        self.raise_event("x_effect", effect=str(effect_id))

    @handle("", "hide")
    def form_hide(self, **event_args):
        self.unmount()
