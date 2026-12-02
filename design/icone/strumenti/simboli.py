"""Nove simboli della serie illustrata: geometria deterministica e ruoli tema."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P={'luce':'#FBF4E6','blu-profondo':'#3E5E6E','blu-tessuto':'#5689A6','corallo':'#D9785F','salvia':'#7FA595','salvia-ombra':'#5F8372','ocra':'#E8B65A','ocra-ombra':'#C69043','ocra-profonda':'#9C6D34'}
def path(d,c):return f'<path d="{d}" fill="var(--{c}, {P[c]})"/>'
def write(id,name,desc,body):
 (ROOT/(id+'.svg')).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" role="img" aria-label="{name}">\n<title>{name}</title>\n<desc>{desc}</desc>\n<!-- Campiture rimappabili; grana esterna. Ruoli descritti in LEGGIMI.md. -->\n'+body+'\n</svg>\n')

body=''
for n,(c,v) in enumerate([('spazio','#FBF4E6'),('acqua','#CC4B3E'),('terra','#356DB3'),('fuoco','#E7C84D'),('aria','#4D9967')]):
 body+=f'<circle cx="24" cy="{5.5+n*6.2:.1f}" r="2.95" fill="var(--chakra-{c}, {v})"/>\n'
body+=path('M20 36Q20 33.8 24 33.8Q28 33.8 28 36L30 36V38H18V36Z','ocra')
body+=path('M15 37H33Q35 37 35 39V41H13V39Q13 37 15 37Z','ocra-ombra')
body+=path('M10 40H38Q40 40 40 42V44H8V42Q8 40 10 40Z','ocra-profonda')
write('famiglia-autoguarigione','Autoguarigione NgalSo','Cinque dischi dall’alto: spazio bianco, acqua rosso, terra blu, fuoco giallo, aria verde. Stupa a gradoni.',body)

body=path('M4 35C3 22 10 10 23 9C36 8 44 21 44 35Q44 37 41 37H38C38 24 33 16 24 16C15 16 10 24 10 35Q10 37 7 37Q4 37 4 35Z','blu-profondo')
body+=path('M13 35C12 26 17 20 24 20C31 20 36 27 35 35Q35 37 32 37Q29 37 29 35C29 29 27 26 24 26C20 26 19 30 19 35Q19 37 16 37Q13 37 13 35Z','corallo')
body+=path('M21 35C21 30 27 30 27 35Q27 37 25.5 37Q24.5 37 24.5 35.5Q24 34.5 23.5 35.5Q23.5 37 22.5 37Q21 37 21 35Z','luce')
write('famiglia-shiva','Shiva','Tre archi concentrici per il canto. Segno astratto senza attributi aggiuntivi.',body)

body=path('M13 5C24 7 31 14 31 24C31 34 24 41 13 43Q10 43 11 40C21 36 26 32 26 24C26 16 21 12 11 8Q10 5 13 5Z','corallo')
body+=path('M12 6Q13 6 13.5 7L21.5 24L13.5 41Q12.5 43 11.5 41L18.5 24L11.5 8Q11 6 12 6Z','luce')
body+=path('M6 23H34L33 18Q33 17 34 18L43 23.2Q44 24 43 24.8L34 30Q33 31 33 30L34 25H6Q4 25 4 24Q4 23 6 23Z','ocra')
body+=path('M6 23L4 20L11 22L12 24L11 26L4 28L6 25Z','ocra-ombra')
write('famiglia-lalita','Lalitā Tripurasundarī','Un arco teso con una freccia.',body)

body=path('M10 36L10 20C10 10 16 5 24 5C33 5 38 11 38 20V36H30V20C30 15 28 12 24 12C20 12 18 15 18 20L18 36Z','ocra')
body+=path('M24 12C28 12 30 15 30 20V36H34V20C34 13 30 9 24 9C19 9 15 13 15 19V36H18V20C18 15 20 12 24 12Z','ocra-ombra')
body+=path('M9 35H39Q41 35 41 37V39H7V37Q7 35 9 35Z','ocra-ombra')
body+=path('M6 39H42Q44 39 44 41V44H4V41Q4 39 6 39Z','ocra-profonda')
write('famiglia-altro','Altro','Nicchia vuota ad arco su due gradoni. Segno neutro.',body)

body=path('M3 14C12 11 14 30 22 30C28 30 28 14 36 13C40 12 43 16 45 19V26C41 22 40 19 36 20C31 22 31 37 22 37C11 37 11 19 3 21Z','salvia')
body+=path('M3 30C11 30 12 13 21 12C31 11 31 30 38 30C41 30 43 27 45 25V33C43 36 40 38 36 37C27 35 28 18 21 19C15 20 14 37 3 37Z','corallo')
body+=path('M22 30C28 30 28 14 36 13L36 20C31 22 31 37 22 37Z','salvia')
write('famiglia-respiro','Respiro','Due onde morbide intrecciate, con alternanza sopra e sotto.',body)

body=path('M21 4C16 7 16 15 22 18C27 21 33 17 34 12C30 17 22 15 21 10Q20 7 21 4Z','luce')
body+=path('M4 30L28 21Q30 20 32 22L43 29Q45 30 43 32L20 42Q18 43 16 42L4 35Q2 34 3 31Z','blu-profondo')
body+=path('M4 29.5L28 20.5Q30 20 32 21.5L43 28.5Q45 30 43 31L20 40.5Q18 41.5 16 40L4 33Q2 31.5 4 29.5Z','salvia')
body+=path('M7 29.2L28 21.2Q29.8 20.5 31 21.4L33 22.7L10 31.6Z','salvia-ombra')
write('famiglia-yoga','Yoga','Tappetino isometrico dalle estremità morbide, sotto una piccola mezzaluna.',body)

body=''
for y in range(4):
 for x in range(2):
  cx,cy=16.8+14.4*x,8.7+10.1*y
  c='corallo' if (x+y)%2==0 else 'salvia'
  body+=f'<g data-tassello="{y*2+x+1}" transform="translate({cx} {cy})">'+path('M-4.8-4H2Q4-3 5.4 0L5.4 3.3Q5.4 4.3 4 4.3H-2Q-4 3.2-5.4 0V-3Q-5.4-4-4.8-4Z',c)+path('M-5.4 0Q-3 2.4-1.5 2.8L5.4 2.8V3.3Q5.4 4.3 4 4.3H-2Q-4 3.2-5.4 0Z','ocra-ombra' if c=='corallo' else 'salvia-ombra')+'</g>'
write('famiglia-corpo','Corpo e medicina cinese','Otto tasselli morbidi disposti in due colonne e quattro righe, come un broccato.',body)

body=path('M32 16C44 9 48 26 35 29L34 25C42 23 41 16 34 20Z','ocra-ombra')
body+=path('M8 15C12 13 30 13 36 15L34 29Q31 34 22 34Q13 34 10 29Z','corallo')
body+=path('M8 15C13 18 20 19 24 19L23 34C16 34 12 32 10 29Z','ocra')
body+=path('M8 15C8 11 16 9 23 9C31 9 37 12 36 15C35 19 27 21 21 20C13 20 7 18 8 15Z','luce')
body+=path('M11 15C12 12 19 12 23 12C28 12 33 13 33 15C32 17 26 18 22 17.8C16 18 12 17 11 15Z','blu-profondo')
body+=path('M6 39Q7 37 11 37L15 35L15 31Q15 29 17 30Q19 31 19 34L23 35L28 32Q30 31 31 33Q32 35 29 37L34 38L38 37Q41 37 41 39Q41 41 37 42L29 41L26 44Q24 46 22 44Q21 43 23 41L17 40L12 42Q9 44 7 42Q5 41 6 39Z','ocra')
body+=path('M7 40Q8 42 12 40L17 38L26 39L32 40L38 39L40 39Q41 41 37 42L29 41L26 44Q24 46 22 44Q21 43 23 41L17 40L12 42Q9 44 7 42Z','ocra-ombra')
write('famiglia-ayurveda','Rimedi ayurvedici','Una tazza vista in prospettiva con una radice di zenzero.',body)

body=path('M33 7C20 0 5 10 5 24C5 39 20 47 33 40Q35 39 33 36L31 33C20 39 11 32 11 24C11 14 21 9 30 14L33 11Q35 8 33 7Z','salvia')
body+=path('M8 14C1 26 8 41 21 42Q27 43 33 40Q35 39 33 36L31 33Q24 37 18 34C10 31 8 23 8 14Z','salvia-ombra')
body+=f'<circle cx="40" cy="24" r="3.2" fill="var(--luce, #FBF4E6)"/>'
for dx in [0,7,14]:
 body+=path(f'M{16+dx} 18Q{18+dx} 17 {18+dx} 19L{15+dx} 30Q{14+dx} 32 {12+dx} 30L{15+dx} 19Q{15+dx} 18 {16+dx} 18Z','corallo')
write('famiglia-timer','Timer e sottofondi','Arco di cerchio aperto su un punto, con tre tratti di pioggia.',body)
print('Nove simboli aggiornati')
