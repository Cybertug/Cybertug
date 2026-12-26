"""Run before xcodegen, using the public iOS OAuth client ID."""
import plistlib, re, sys
from pathlib import Path
client = sys.argv[1].strip()
if not re.fullmatch(r'[0-9]+-[a-zA-Z0-9]+\.apps\.googleusercontent\.com',client):
    sys.exit("Expected the public iOS client ID for com.cybertug.schoolzonegps")
scheme = '.'.join(reversed(client.split('.')))
Path(__file__).with_name('GoogleInfo.plist').write_bytes(plistlib.dumps({
    'GIDClientID': client, 'CFBundleURLTypes': [{'CFBundleURLSchemes': [scheme]}]
}))
