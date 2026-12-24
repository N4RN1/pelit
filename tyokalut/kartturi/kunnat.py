import rdata,os,re,json,unicodedata,warnings
warnings.simplefilter('ignore')
def rd(y): return list(rdata.read_rda(f'geofi/data/{y}.rda').values())[0]
k=rd('municipality_key_2026');k.columns=[str(c) for c in k.columns]
p=rd('sotkadata_population');p.columns=[str(c) for c in p.columns]
print('popyear',p.year.max())
svg={unicodedata.normalize('NFC',f[:-4]) for f in os.listdir('vaakunapeli/src/img')}
png={f[:-4] for f in os.listdir('vaakunat') if f.endswith('.png')}
def sl(s): return s.lower().replace('ä','a').replace('ö','o').replace('å','a').replace(' ','-')
names=list(k.municipality_name_fi)
print('no svg',[n for n in names if n not in svg]); print('no png',[n for n in names if sl(n) not in png]); print(sorted(png-{sl(n) for n in names}))
C="Akaa Alajärvi Alavus Espoo Forssa Haapajärvi Haapavesi Hamina Hanko Harjavalta Heinola Helsinki Huittinen Hyvinkää Hämeenlinna Iisalmi Ikaalinen Imatra Joensuu Jyväskylä Jämsä Järvenpää Kaarina Kajaani Kalajoki Kangasala Kankaanpää Kannus Karkkila Kaskinen Kauhajoki Kauhava Kauniainen Kemi Kemijärvi Kerava Keuruu Kitee Kiuruvesi Kokemäki Kokkola Kotka Kouvola Kristiinankaupunki Kuhmo Kuopio Kurikka Kuusamo Lahti Laitila Lappeenranta Lapua Lieksa Lohja Loimaa Loviisa Maarianhamina Mikkeli Mänttä-Vilppula Naantali Nivala Nokia Nurmes Närpiö Orimattila Orivesi Oulainen Oulu Outokumpu Paimio Parainen Parkano Pietarsaari Pieksämäki Pori Porvoo Pudasjärvi Pyhäjärvi Raahe Raasepori Raisio Rauma Riihimäki Rovaniemi Saarijärvi Salo Sastamala Savonlinna Seinäjoki Somero Suonenjoki Tampere Tornio Turku Ulvila Uusikaarlepyy Uusikaupunki Vaasa Valkeakoski Vantaa Varkaus Viitasaari Virrat Ylivieska Ylöjärvi Ähtäri Äänekoski".split()
print(len(C),[c for c in C if c not in names])
print(k.groupby('maakunta_name_fi').size().to_dict(), k[['maakunta_code','maakunta_name_fi','maakunta_name_sv']].drop_duplicates().values.tolist())
