import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
P=sys.argv[1]
f=TTFont('node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-standard-normal.woff2')
print({a.axisTag:(a.minValue,a.maxValue) for a in f['fvar'].axes})
f=instantiateVariableFont(f,{'wght':700,'wdth':112} | ({'opsz':32} if any(a.axisTag=='opsz' for a in f['fvar'].axes) else {}))
gs=f.getGlyphSet();cm=f.getBestCmap();s=38/f['head'].unitsPerEm
x=0;d=''
for c in 'Trainbearer':
    g=cm[ord(c)];pen=SVGPathPen(gs,ntos=lambda v:('%.2f'%v).rstrip('0').rstrip('.'));gs[g].draw(TransformPen(pen,(s,0,0,-s,76+x,46)));d+=pen.getCommands();x+=gs[g].width*s-0.5
W=round(76+x+2)
# A skirt from the waist to the end of its train, in three cloth panels.
folds=['M16 5h5.5C22 25 20 42 16 58 11 57.5 7 56.5 3 55 11 40 15 24 16 5Z','M24.5 5H29C30 25 32 42 37 58.5 31 59.300 25 59.300 19.5 58.700 23 42 25 25 24.5 5Z','M32 5h4C38 26 46 43 62 53 56 56 49 57.300 40.5 58.200 35 42 33 25 32 5Z']
sym=lambda c:''.join(f'<path fill="{c}" d="{p}"/>' for p in folds)
o=open
o(P+'/brand/symbol.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Trainbearer">{sym("#1D3BB3")}</svg>\n')
o(P+'/brand/symbol-one-colour.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Trainbearer">{sym("currentColor")}</svg>\n')
o(P+'/brand/favicon.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1D3BB3"/><g transform="translate(4 5) scale(.86)">{sym("#fff")}</g></svg>\n')
o(P+'/brand/logo.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} 64" role="img" aria-label="Trainbearer">{sym("#1D3BB3")}<path fill="#101B4D" d="{d}"/></svg>\n')
o(P+'/brand/logo-white.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} 64" role="img" aria-label="Trainbearer">{sym("#fff")}<path fill="#fff" d="{d}"/></svg>\n')
