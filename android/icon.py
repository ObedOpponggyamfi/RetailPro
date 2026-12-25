from playwright.sync_api import sync_playwright
mark='''<g transform="translate(256 256) scale({s}) translate(-256 -256)"><path d="M194 190v-30a62 62 0 0 1 124 0v30" fill="none" stroke="#F2A31B" stroke-width="24" stroke-linecap="round"/><path d="M146 182h220a14 14 0 0 1 14 13l14 187a20 20 0 0 1-20 22H138a20 20 0 0 1-20-22l14-187a14 14 0 0 1 14-13z" fill="#F6F8F6"/><g fill="#0B3D2E"><rect x="172" y="238" width="18" height="112"/><rect x="202" y="238" width="9" height="112"/><rect x="223" y="238" width="26" height="112"/><rect x="262" y="238" width="9" height="112"/><rect x="283" y="238" width="18" height="112"/><rect x="322" y="238" width="18" height="112"/></g><rect x="150" y="289" width="212" height="10" fill="#F2A31B"/></g>'''
def svg(s,bg): return f'<body style="margin:0"><svg width="100%" height="100vh" viewBox="0 0 512 512">{bg}{mark.format(s=s)}</svg>'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for path,sz,s,bg in [('drawable-xxxhdpi/ic_fg',432,.78,''),('mipmap-xxxhdpi/ic_launcher',192,1.05,'<rect width="512" height="512" rx="110" fill="#0B3D2E"/>'),('mipmap-xhdpi/ic_launcher',96,1.05,'<rect width="512" height="512" rx="110" fill="#0B3D2E"/>')]:
        pg=b.new_page(viewport={'width':sz,'height':sz}); pg.set_content(svg(s,bg)); pg.screenshot(path=f'android/res/{path}.png',omit_background=True)
