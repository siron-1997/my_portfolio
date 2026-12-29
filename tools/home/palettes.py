"""Blender export palette, in display RGB. Light levels follow the storyboard."""
import math

# Sky / depth / pine, trunk, water, bush, stone / cloud / light / sun or moon.
SKIES = {
    "lunch": ("4fa9c4 9bd2d2 e9f1d6", "357a68 256a68 4c94a0 9cc8cc",
              "14564f 4d2c40 bfe4e2 4b9468 7d5462", "ffffff", .75, (.1,.92,.25), "fff6cf",.081,29),
    "evening": ("7fb8b4 b9cda4 efd98f f6cf84", "2a5069 0b2f49 1f5577 6683a0",
                "06293f 2b2036 5f7192 23504a 5b3145", "fbe9b8", .5, (.85,.6,.95), "ffac08",.022,34),
    "night": ("0d1240 2a2e6e 6a5596", "1a2852 0b1434 232f69 4a4d8a",
              "081030 1c0f2e 4a5596 142c46 33203f", "8a80bc", .3, (.95,.42,1.15), "f6ecd0",.093,23.8),
    "rain": ("758793 bcc3ba", "2c4250 35505e 5d7580 9aa8ab",
             "223c49 2f2233 8396a0 35544f 4c3c48", "8c9aa2",.75, (.85,.6,.95), "ffffff",0,0)
}
# Ground, pines, undergrowth, slope highlights.
SEASONS = {
    "spring": ("87b55d","3b895d","e9a7b4","cadd83"),
    "summer": ("357a68","14564f","4b9468","65b388"),
    "autumn": ("a77643","ab4328","d2902d","ecae47"),
    "winter": ("c7e2ed","244e63","a5c7cc","f1f7ff")
}


def blend(a,b,t):
    return ''.join(f'{round(x*(1-t)+y*t):02x}' for x,y in zip(bytes.fromhex(a),bytes.fromhex(b)))


def palettes(ridge):
    result = {}
    for season,(ground,pine,bush,highlight) in SEASONS.items():
        result[season] = {}
        for key,(sky,depth,local,cloud,opacity,light,disc,lift,size) in SKIES.items():
            amount = {"lunch":.84,"evening":.53,"night":.25,"rain":.47}[key]
            if season == "summer": amount = 0
            if season == "winter": amount = min(.96,amount*1.18)
            tree,trunk,water,shrub,rock = local.split()
            colors = [blend(shade,ground,amount*weight) for shade,weight in zip(depth.split(),[1,.79,.54,.17])]
            result[season][key] = dict(
                sky=sky.split(),depth=colors,tree=blend(tree,pine,amount),trunk=trunk,
                river=water,bush=blend(shrub,bush,amount),rock=rock,
                highlight=blend(tree,highlight,amount),cloud=cloud,opacity=opacity,
                light=light,disc=disc,elevation=5+620*math.tan(ridge+lift),size=size,
                east=1+620*math.sin(math.radians(16 if key in ("lunch","night") else 13)))
    return result
