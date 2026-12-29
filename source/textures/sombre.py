# Variantes pour le thème sombre : le papier devient nuit, l'encre prend la couleur claire du chapitre.
import os
from PIL import Image
import numpy as np
D=os.path.dirname(os.path.abspath(__file__))+'/'
for i,ac in {0:(184,171,255),1:(255,157,104),3:(239,189,88),5:(255,143,182)}.items():
    a=np.asarray(Image.open(D+f't{i}.png').convert('RGB'),float)/255; L=a@[.3,.59,.11]
    g=np.clip((L.max()-L)/(L.max()-L.min()),0,1)[...,None]**.85; P=np.array([24,30,56])/255; A=np.array(ac)/255
    Image.fromarray(((P+(A-P)*g*.92)*255).astype('uint8')).save(D+f'../../textures/t{i}n.webp',quality=82,method=6)
