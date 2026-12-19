from anvil import *
from anvil.js import window

from ._anvil_designer import QrCodeTemplate


class QrCode(QrCodeTemplate):
    """A QR code drawn as SVG (PB.qr in pb-booth.js, using pb-qrgen.js = qrcode-generator, MIT)."""

    def __init__(self, **properties):
        self._text, self._label, self._ready = "", "QR code", False
        super().__init__(**properties)
        self._ready = True
        self._draw()

    def _draw(self):
        if self._ready:
            window.PB.qr(self.dom_nodes["art"], self._text, self._label)

    @property
    def text(self):
        return self._text

    @text.setter
    def text(self, value):
        self._text = value or ""
        self._draw()

    @property
    def label(self):
        return self._label

    @label.setter
    def label(self, value):
        self._label = value or "QR code"
        self._draw()
