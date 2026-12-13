import shutil
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
dist_path = os.path.join(BASE_DIR, 'dist')
zip_output = os.path.join(BASE_DIR, 'dist')

shutil.make_archive(zip_output, 'zip', dist_path)
print("dist.zip created successfully in the project root directory.")
