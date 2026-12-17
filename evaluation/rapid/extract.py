"""Convert the original DMRC-hosted Rapid Metro PDF to grouped item labels.
Run python3 evaluation/rapid/extract.py path/to/pdf > evaluation/rapid/groups.json
Needs pdftotext (Poppler). The original PDF is not redistributed.
"""
import collections, hashlib, json, pathlib, re, subprocess, sys
pdf=pathlib.Path(sys.argv[1])
if hashlib.sha256(pdf.read_bytes()).hexdigest()!='09eb20fef9181310bc35bb1793b45e21a350d56215f6c6aa9d9528fbc487d9aa':
    raise ValueError('Source changed. Recheck the layout and multi-line records before importing.')
raw=subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True)
# Handle the three descriptions that span lines using the published row numbers.
wrapped={33:'Sportswear bag',121:'Mixed belongings',136:'Mixed belongings'}
aliases={'Watter Bottle':'Water bottle','Airpods':'Ear pods','Ladies Sandle':'Sandals',
         'Ladies Hair Clature':'Hair clip','Sunglass':'Sunglasses','Wifi Device':'Wi-Fi device',
         'Bag Containing Cloth':'Bag with clothes','Bag with Clothes':'Bag with clothes',
         'The Inner Circle Card':'Membership card','Airpods Charging Case':'Earbud charging case',
         'Gents Wallet':"Men’s wallet",'Ladies Wallet':"Women’s wallet",'Civil Tools':'Construction tools',
         'Golden Color Ring':'Gold-coloured ring','Screw Driver Set':'Screwdriver set'}
pattern=r'^\s*(\d+)\s+(\d+ [A-Za-z]+ \d+)\s+(Phase [123]|Sector 54 Chowk|Sector [0-9-]+|Sikanderpur|Moulsari Avenue|Cyber City|Belvedere Towers)\s*(.*?)\s*$'
groups=collections.defaultdict(list)
ids=[]
for line in raw.splitlines():
    m=re.match(pattern,line)
    if not m: continue
    num,date,station,rest=m.groups()
    num=int(num)
    if num in wrapped: label=wrapped[num]
    else:
        name,qty=rest.rsplit(None,1)
        assert qty.isdigit() and name
        label=aliases.get(name,name.capitalize())
    ids.append(num)
    groups[label].append([num,station,int(date.split()[-1])%100+2000])
assert ids==list(range(1,141)), 'Expected all 140 rows in order'
out=[dict(id='RM-%02d'%i,lang='en',text=label,rows=rows) for i,(label,rows) in enumerate(sorted(groups.items()),1)]
print(json.dumps(out,ensure_ascii=False,indent=2))
