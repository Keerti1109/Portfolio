"""Sync the original résumé into the site's static assets without modifying it."""
from pathlib import Path
from shutil import copyfile

source = Path('KirtiShahapurkar.pdf')
copyfile(source, Path('public') / source.name)
