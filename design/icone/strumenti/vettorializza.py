"""Converte le tre illustrazioni approvate in campiture SVG rimappabili.
Richiede Pillow, numpy, scipy e vtracer. La texture resta nei PNG di riferimento;
non viene trasformata in migliaia di tracciati. Non modifica src/.
Uso: PYTHONPATH=/tmp/lungta-vector-tools python3 design/icone/strumenti/vettorializza.py
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
import vtracer

ROOT=Path(__file__).resolve().parents[1]
# RGB di campionamento dell'illustrazione → ruolo semantico e fallback alba.
COMMON=[
 ((250,240,219),'luce','#FBF4E6'),
 ((243,224,188),'tessuto-ombra','#F1DCCB'),
 ((55,94,119),'blu-profondo','#3E5E6E'),
 ((80,137,177),'blu-tessuto','#5689A6'),
 ((130,179,218),'blu-fiore','#82B3DA'),
 ((232,185,103),'ocra','#E8B65A'),
 ((193,133,60),'ocra-ombra','#C69043'),
 ((219,129,99),'corallo','#D9785F'),
 ((133,171,146),'salvia','#7FA595'),
 ((101,141,118),'salvia-ombra','#5F8372'),
 ((65,48,31),'dettaglio','#24211F'),
]
SPECS=[
 ('app-lungta','Lung-ta','cavallo-grana.png',[0,2,5,7,8,10]),
 ('famiglia-tara','Tara','tara-grana.png',[0,2,3,4,5,7,8]),
 ('famiglia-sarasvati','Sarasvatī','sarasvati-grana.png',[0,2,3,5,6,7,8]),
]

def convert(id,name,file,indices):
    colors=[COMMON[i] for i in indices]
    # Il downsampling e il filtro rimuovono soltanto la grana prima del tracciamento.
    im=Image.open(ROOT/'campioni'/file).convert('RGBA').resize((768,768),Image.Resampling.LANCZOS)
    a=np.array(im.getchannel('A'))>160
    rgb=np.array(im.convert('RGB').filter(ImageFilter.MedianFilter(5)),dtype=np.float32)
    samples=np.array([c[0] for c in colors],dtype=np.float32)
    distances=((rgb[:,:,None,:]-samples[None,None,:,:])**2).sum(axis=3)
    labels=distances.argmin(axis=2).astype(np.uint8)+1
    labels[~a]=0
    labels=np.array(Image.fromarray(labels).filter(ImageFilter.ModeFilter(3)))
    # Speckles troppo piccoli non devono diventare attributi o macchie vettoriali.
    for k in range(1,len(colors)+1):
        components,n=ndimage.label(labels==k)
        sizes=np.bincount(components.ravel())
        tiny=(sizes<16);tiny[0]=False
        mask=tiny[components]
        if mask.any():
            _,nearest=ndimage.distance_transform_edt(mask,return_indices=True)
            labels[mask]=labels[tuple(nearest[:,mask])]
    palette=np.array([(0,0,0)]+[tuple(bytes.fromhex(c[2][1:])) for c in colors],dtype=np.uint8)
    rgba=np.dstack((palette[labels],np.where(labels==0,0,255).astype(np.uint8)))
    with TemporaryDirectory(prefix='lungta-vector-') as temp:
        raster=Path(temp)/'campiture.png';vector=Path(temp)/'tracciato.svg'
        Image.fromarray(rgba).save(raster)
        vtracer.convert_image_to_svg_py(str(raster),str(vector),colormode='color',hierarchical='stacked',mode='spline',filter_speckle=12,color_precision=8,layer_difference=1,corner_threshold=90,length_threshold=4,max_iterations=10,splice_threshold=45,path_precision=2)
        tree=ET.parse(vector)
        paths=[]
        for el in tree.getroot():
            if el.tag.split('}')[-1]!='path':continue
            fill=el.attrib.get('fill','').upper()
            rgb_fill=np.array(tuple(bytes.fromhex(fill[1:])),dtype=float)
            match=min(colors,key=lambda c:sum((rgb_fill-np.array(tuple(bytes.fromhex(c[2][1:]))))**2))
            el.set('fill',f'var(--{match[1]}, {match[2]})')
            el.tag='path'
            paths.append(ET.tostring(el,encoding='unicode'))
    # Pochi dettagli di riconoscimento disegnati a scala 48: non si traccia la grana del viso.
    details={
      'app-lungta':'<path fill="var(--dettaglio, #24211F)" d="M41.55 12.1Q42.25 12.1 42.65 12.85Q41.9 12.85 41.55 12.1Z"/>',
      'famiglia-tara':'<path fill="var(--blu-profondo, #3E5E6E)" d="M22.45 11.35Q23.25 11.85 24.1 11.3Q23.4 12.2 22.45 11.35ZM25.55 11.1Q26.3 11.6 27.05 10.95Q26.45 11.9 25.55 11.1Z"/><path fill="var(--salvia-ombra, #5F8372)" d="M24.05 13.35Q24.65 13.6 25.3 13.3Q24.8 14 24.05 13.35Z"/>',
      'famiglia-sarasvati':'<path fill="var(--blu-profondo, #3E5E6E)" d="M21.25 11.1Q22.05 11.65 22.85 11.1Q22.15 12 21.25 11.1ZM24.4 11.35Q25.2 11.9 26 11.35Q25.2 12.25 24.4 11.35Z"/>'
    }[id]
    text=f'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" role="img" aria-label="{name}">\n<title>{name}</title>\n<desc>Illustrazione vettoriale dalla direzione figurativa approvata. Grana esterna, colori semantici rimappabili.</desc>\n<!-- Origine: campioni/{file}; vedi LEGGIMI.md per ruoli colore e riferimento. -->\n<g transform="scale(0.0625)">\n'+ '\n'.join(paths)+'\n</g>\n'+details+'\n</svg>\n'
    (ROOT/(id+'.svg')).write_text(text)
    print(id,len(paths),'tracciati',len(text),'byte')

if __name__=='__main__':
    for args in SPECS:convert(*args)
