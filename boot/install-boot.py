#!/usr/bin/env python3
"""Twerp's power-on logo and boot animation for an unlocked Echo Show 5, 1st gen (checkers), running LineageOS.

  python3 install-boot.py --check     look only, change nothing
  python3 install-boot.py             animation first, then the power-on logo
  python3 install-boot.py --undo      put back what was there before

The power-on logo lives in a 6105-byte slot inside the unlock's bootloader, in the expdb partition. This writes that
slot and nothing else, only when it holds the exact Tater logo (so the place is certain), and reads all of expdb back.
"""
import hashlib, os, re, shutil, struct, subprocess, sys, time, zipfile, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); AT, SIZE, RAW = 335308, 6105, 315 * 170 * 4
TATER = '9cfa08b845406dea4e1aa6b3878126afce16aa05a2a9afe5058c8c84d034c7d6'
sha = lambda b: hashlib.sha256(b).hexdigest()
TMP = '/data/local/tmp/'

def stop(why): sys.exit('\nSTOPPED: %s' % why)
def adb(*a, ok=True, raw=False, **k):
    r = subprocess.run(['adb', '-s', SERIAL] + list(a), stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL, **k)
    if ok and r.returncode: stop('adb %s failed: %s' % (a[0], (r.stderr or r.stdout).decode(errors='replace').strip()))
    return r.stdout if raw else r.stdout.decode(errors='replace').replace('\r', '').strip()
def sh(c, ok=False): return adb('shell', c, ok=ok)
def yes(q): return input(q + ' [yes/no] ').strip().lower() in ('yes', 'y')

def device():
    out = subprocess.run(['adb', 'devices'], stdout=subprocess.PIPE).stdout.decode().split('\n')[1:]; d = [l.split()[:2] for l in out if l.strip()]
    if any(s == 'unauthorized' for _, s in d): stop('tap Allow on the Echo, then run this again.')
    d = [n for n, s in d if s == 'device']
    if len(d) != 1: stop('I need exactly one Echo plugged in and running, and I see %d.' % len(d))
    return d[0]
def root():
    out = adb('root', ok=False); adb('wait-for-device')
    for _ in range(40):
        if sh('id -u') == '0': return
        time.sleep(0.25)
    stop('adb is not root. On the Echo: Android settings, System, Developer options, turn on "Rooted debugging". (%s)' % out)

# ---------------------------------------------------------------- power-on logo
def expdb():
    f = re.findall(r'(mmcblk0p\d+)/uevent', sh('for f in /sys/class/block/mmcblk0p*/uevent; do grep -qx PARTNAME=expdb "$f" && echo "$f"; done'))
    if len(f) != 1: stop('there should be one expdb partition, and I found %d.' % len(f))
    return '/dev/block/' + f[0], int(sh('cat /sys/class/block/%s/size' % f[0])) * 512
def read_flash(part, size):
    sh('sync; echo 3 > /proc/sys/vm/drop_caches') # from the flash itself, not from memory
    b = adb('exec-out', 'dd if=%s bs=65536 2>/dev/null' % part, raw=True)
    if len(b) != size or sh('sha256sum %s' % part).split(' ')[0] != sha(b): stop('two reads of the bootloader did not match. Nothing was written. Try another cable.')
    return b
def slot(path):
    b = open(path, 'rb').read(); n, total, off = struct.unpack_from('<III', b)
    if len(b) != SIZE or n != 1 or off != 12 or len(zlib.decompress(b[12:total])) != RAW: stop('the logo file %s is damaged.' % path)
    return b
def put(part, new):
    """Write one slot. True when the whole partition reads back as wanted."""
    now, want = new
    tmp = os.path.join(BACK, 'slot.tmp'); open(tmp, 'wb').write(want[AT:AT + SIZE]); adb('push', tmp, TMP + 'slot.bin'); os.remove(tmp)
    if sh('sha256sum %sslot.bin' % TMP).split(' ')[0] != sha(want[AT:AT + SIZE]): stop('the logo changed on its way to the Echo. Nothing was written.')
    sh('dd if=%sslot.bin of=%s bs=1 seek=%d count=%d conv=notrunc 2>/dev/null; sync; rm -f %sslot.bin' % (TMP, part, AT, SIZE, TMP))
    sh('sync; echo 3 > /proc/sys/vm/drop_caches'); return sh('sha256sum %s' % part).split(' ')[0] == sha(want)
def rescue(part, saved, path):
    print('That did not read back right. Putting your saved bootloader back...'); adb('push', path, TMP + 'expdb.img')
    for _ in range(3):
        if sh('sha256sum %sexpdb.img' % TMP).split(' ')[0] == sha(saved):
            sh('dd if=%sexpdb.img of=%s bs=65536 conv=notrunc 2>/dev/null; sync; echo 3 > /proc/sys/vm/drop_caches' % (TMP, part))
            if sh('sha256sum %s' % part).split(' ')[0] == sha(saved): sh('rm -f %sexpdb.img' % TMP); stop('the logo did not stick, so everything was put back exactly as it was. The Echo is fine.')
        adb('push', path, TMP + 'expdb.img')
    stop('DO NOT UNPLUG OR RESTART THE ECHO. The bootloader is not right yet. Your good copy is %s. Get help before doing anything else.' % path)
def logo(check):
    part, size = expdb(); b = read_flash(part, size); have = b[AT:AT + SIZE]; mine = slot(os.path.join(HERE, 'twerp-wordmark.bin')); path = os.path.join(BACK, 'expdb-before.img')
    if have == mine: print('Power-on logo: Twerp is already there.'); return
    if b[:4] != b'\x88\x16\x88\x58' or sha(have) != TATER: stop('the slot does not hold the Tater logo I expected (%s), so I will not touch the bootloader. The boot animation is not affected.' % sha(have)[:12])
    print('Power-on logo: Tater, exactly where expected in %s. Safe to swap.' % part)
    if check: return
    if not os.path.exists(path): open(path, 'wb').write(b)
    if open(path, 'rb').read() != b: stop('%s is from an earlier state. Move it somewhere safe and run this again.' % path)
    print('\nNext is the bootloader. It takes a few seconds, and only the logo changes. Your copy is saved in\n  %s\nThe Echo must stay plugged in, both power and USB, until this says done. If power is lost mid-write, it may not start\nand would need the unlock done again.' % path)
    if not yes('Write the logo?'): print('Skipped the power-on logo.'); return
    want = b[:AT] + mine + b[AT + SIZE:]
    if put(part, (b, want)): print('Power-on logo: written, and the whole bootloader reads back right.')
    else: rescue(part, b, path)

# ---------------------------------------------------------------- boot animation
def spot():
    for p in ('/product/media/bootanimation.zip', '/oem/media/bootanimation.zip', '/system/media/bootanimation.zip'):
        if sh('test -f %s && echo yes' % p) == 'yes': return p
    return '/system/media/bootanimation.zip'
def writable(p):
    for m in ('/' + p.split('/')[1], '/'): sh('mount -o rw,remount %s 2>/dev/null' % m)
    d = os.path.dirname(p); r = sh('mkdir -p %s && touch %s/.t && rm %s/.t && echo ok' % (d, d, d)).endswith('ok')
    if not r: print('  could not write to %s: %s' % (d, sh('touch %s/.t 2>&1' % d)))
    return r
def place(src, p):
    adb('push', src, TMP + 'b.zip'); sh('cat %sb.zip > %s && chmod 644 %s && chown root:root %s && restorecon %s 2>/dev/null; sync; rm -f %sb.zip' % (TMP, p, p, p, p, TMP))
    return sh('sha256sum %s' % p).split(' ')[0] == sha(open(src, 'rb').read())
def preview():
    print('  Watch the Echo...'); sh('setprop service.bootanim.exit 0')
    p = subprocess.Popen(['adb', '-s', SERIAL, 'shell', '/system/bin/bootanimation'], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    a = input('  Is Twerp right side up? Type y for yes, l if his top points left, r if it points right, n if you see nothing: ').strip().lower()[:1]
    sh('setprop service.bootanim.exit 1; pkill -x bootanimation'); p.terminate(); return a
def animation(check):
    p = spot(); old = os.path.join(BACK, 'bootanimation-before.zip'); print('Boot animation: %s' % p)
    if check: print('  space free: %s' % sh('df -h %s | tail -1' % os.path.dirname(p))); return
    if sh('test -f %s && echo yes' % p) == 'yes' and not os.path.exists(old): adb('pull', p, old)
    if not writable(p): print('  Skipping the animation. Nothing was changed.'); return
    for turn in ('normal',):
        while turn:
            if not place(os.path.join(HERE, 'bootanimation-%s.zip' % turn), p):
                print('  It did not copy right (not enough space?). Putting the old one back.'); os.path.exists(old) and place(old, p); return
            a = preview(); turn = {'l': 'right', 'r': 'left'}.get(a) if turn == 'normal' else None
            if a == 'n': print('  Could not show it live. It is installed, so look at the next restart.')
    print('Boot animation: installed.')

def undo():
    b0, z0 = os.path.join(BACK, 'expdb-before.img'), os.path.join(BACK, 'bootanimation-before.zip'); p = spot()
    if os.path.exists(z0) and writable(p): print('Boot animation: %s' % ('put back.' if place(z0, p) else 'could not be put back.'))
    if os.path.exists(b0):
        part, size = expdb(); b = read_flash(part, size); s = open(b0, 'rb').read(); want = b[:AT] + s[AT:AT + SIZE] + b[AT + SIZE:]
        if b == s: print('Power-on logo: already the old one.'); return
        if want != s: stop('the bootloader has changed in other ways since the backup, so I will not touch it.')
        if yes('Put the old power-on logo back? Keep the Echo plugged in.'): print('Power-on logo: put back.') if put(part, (b, want)) else rescue(part, s, b0)

if __name__ == '__main__':
    if not shutil.which('adb'): stop('adb is missing. Run: brew install --cask android-platform-tools')
    SERIAL = device(); a = sys.argv[1:]
    if sh('getprop ro.product.device') != 'checkers': stop('this is not an Echo Show 5 1st gen running Lineage.')
    BACK = os.path.join(HERE, 'backup-' + re.sub(r'\W', '', SERIAL)); os.makedirs(BACK, exist_ok=True); root()
    if '--undo' in a: undo()
    else:
        animation('--check' in a); logo('--check' in a)
        print('\nChecked. Nothing was changed.' if '--check' in a else '\nDone. To see it all: adb reboot')
