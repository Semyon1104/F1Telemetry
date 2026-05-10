import easyocr
import pandas as pd
import cv2
import os
from pathlib import Path
import sys
import argparse


def parse_fast_result(image_path: str, output_path: str = None):
    """Parse screenshot with results and save to Excel"""

    # Check if file exists
    if not os.path.exists(image_path):
        print(f"[ERROR] Image not found: {image_path}")
        return False

    # If output_path not specified, save next to image
    if output_path is None:
        image_dir = Path(image_path).parent
        output_path = image_dir / 'fast_result.xlsx'

    try:
        # EasyOCR
        reader = easyocr.Reader(['en'], gpu=False)

        # Load image
        image = cv2.imread(image_path)
        if image is None:
            print(f"[ERROR] Failed to load image: {image_path}")
            return False

        print(f"[INFO] Recognizing text in {Path(image_path).name}...")

        # Recognize text
        result = reader.readtext(image)

        # Extract text
        texts = [item[1] for item in result]
        full_text = ' '.join(texts)

        print("[INFO] Recognized text:")
        print(full_text[:500])

        # Convert to table
        lines = [line.strip() for line in full_text.split('\n') if line.strip()]
        data = []

        for line in lines:
            parts = line.split()
            if len(parts) >= 4:
                data.append(parts)

        if data:
            max_cols = max(len(row) for row in data)
            for row in data:
                while len(row) < max_cols:
                    row.append('')

            df = pd.DataFrame(data[1:], columns=data[0][:max_cols])
            print(f"[OK] Recognized {len(df)} rows")

            # Save to Excel
            csv_path = output_path.with_suffix('.csv')
            df.to_csv(csv_path, index=False, encoding='utf-8-sig')
            print(f"[OK] Saved to: {csv_path}")
            return True
        else:
            print("[ERROR] Failed to recognize table")
            return False

    except Exception as e:
        print(f"[ERROR] {e}")
        return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--path', type=str, required=True, help='Path to test.png')
    args = parser.parse_args()

    parse_fast_result(args.path)


if __name__ == "__main__":
    main()