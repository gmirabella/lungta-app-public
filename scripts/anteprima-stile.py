"""Tavola tipografica (non uno screenshot dell'app), dagli asset e colori correnti."""
from pathlib import Path
from PIL import Image, ImageFont, ImageDraw
import re
root=Path(__file__).resolve().parents[1]
s=(root/'src/ui/tema.ts').read_text()
def colore(nome):return re.search(r"\b"+nome+r": '(#[A-Fa-f0-9]+)'",s)[1]
bg=Image.new('RGBA',(960,520),colore('fondo'))
tile=Image.open(root/'src/ui/grana-scura.png').convert('RGBA')
for y in range(0,520,160):
 for x in range(0,960,160):bg.alpha_composite(tile,(x,y))
d=ImageDraw.Draw(bg);base=root/'node_modules/@expo-google-fonts'
def lora(n):return ImageFont.truetype(str(base/'lora/400Regular/Lora_400Regular.ttf'),n)
def nunito(n):return ImageFont.truetype(str(base/'nunito-sans/400Regular/NunitoSans_400Regular.ttf'),n)
def medium(n):return ImageFont.truetype(str(base/'nunito-sans/600SemiBold/NunitoSans_600SemiBold.ttf'),n)
ink,muted=colore('inchiostro'),colore('attenuato')
d.text((48,40),'Lung-ta',font=lora(48),fill=ink)
d.text((48,118),'Blu profondo, colore e materia.',font=nunito(22),fill=muted)
d.line((48,182,912,182),fill=colore('linea'),width=1)
d.text((48,218),'15° giorno lunare',font=lora(38),fill=ink)
d.text((48,278),'luna crescente',font=nunito(23),fill=muted)
d.text((530,218),'Consiglio',font=medium(20),fill=muted)
d.text((530,264),'Nāḍī śodhana',font=lora(32),fill=ink)
d.text((530,322),'Uno spazio per la pratica.',font=nunito(22),fill=ink)
d.text((48,441),'Lora · titoli',font=nunito(18),fill=muted)
d.text((530,441),'Nunito Sans · lettura e controlli',font=nunito(18),fill=muted)
bg.convert('RGB').save(root/'design/restyling/blu-font.png')
