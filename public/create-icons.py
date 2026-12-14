from PIL import Image, ImageDraw, ImageFont
import os

def create_icon(size, filename):
    # Create a green gradient background
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Draw background circle with gradient-like effect
    margin = size // 8
    draw.ellipse([margin, margin, size - margin, size - margin],
                 fill='#10B981', outline='#059669', width=max(2, size // 64))

    # Draw speech bubble
    bubble_size = size // 2
    bubble_x = (size - bubble_size) // 2
    bubble_y = (size - bubble_size) // 2

    # Main bubble
    draw.ellipse([bubble_x, bubble_y, bubble_x + bubble_size, bubble_y + bubble_size],
                 fill='white')

    # Bubble tail
    tail_points = [
        (bubble_x + bubble_size // 2, bubble_y + bubble_size),
        (bubble_x + bubble_size // 2 - size // 12, bubble_y + bubble_size + size // 10),
        (bubble_x + bubble_size // 2 + size // 12, bubble_y + bubble_size + size // 10),
    ]
    draw.polygon(tail_points, fill='white')

    # Draw "H" in the bubble
    try:
        font_size = size // 2
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
    except:
        font = ImageFont.load_default()

    text = "H"
    bbox = draw.textbbox((0, 0), text, font=font)
    text_width = bbox[2] - bbox[0]
    text_height = bbox[3] - bbox[1]
    text_x = (size - text_width) // 2
    text_y = (size - text_height) // 2 - size // 20

    draw.text((text_x, text_y), text, font=font, fill='#10B981')

    # Save
    img.save(filename, 'PNG')
    print(f"Created {filename} ({size}x{size})")

# Create all required icons
sizes = [72, 96, 128, 144, 152, 192, 384, 512]
for size in sizes:
    create_icon(size, f"/home/dominik/VS Studio/Habla-2/public/icon-{size}.png")

# Create maskable icon (with safe zone)
def create_maskable_icon(size, filename):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Full background for maskable
    draw.ellipse([0, 0, size, size], fill='#10B981')

    # White circle in center (safe zone is center 40%)
    safe_size = int(size * 0.6)
    safe_margin = (size - safe_size) // 2
    draw.ellipse([safe_margin, safe_margin, safe_margin + safe_size, safe_margin + safe_size],
                 fill='white')

    # H in center
    try:
        font_size = safe_size // 2
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
    except:
        font = ImageFont.load_default()

    text = "H"
    bbox = draw.textbbox((0, 0), text, font=font)
    text_width = bbox[2] - bbox[0]
    text_height = bbox[3] - bbox[1]
    text_x = (size - text_width) // 2
    text_y = (size - text_height) // 2

    draw.text((text_x, text_y), text, font=font, fill='#10B981')

    img.save(filename, 'PNG')
    print(f"Created {filename} ({size}x{size})")

create_maskable_icon(512, "/home/dominik/VS Studio/Habla-2/public/maskable-icon.png")

# Create apple touch icon
def create_apple_icon(size, filename):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded square background
    corner_radius = size // 6
    draw.rounded_rectangle([0, 0, size, size], radius=corner_radius, fill='#10B981')

    # White circle in center
    circle_size = int(size * 0.7)
    circle_margin = (size - circle_size) // 2
    draw.ellipse([circle_margin, circle_margin, circle_margin + circle_size, circle_margin + circle_size],
                 fill='white')

    # H
    try:
        font_size = circle_size // 2
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
    except:
        font = ImageFont.load_default()

    text = "H"
    bbox = draw.textbbox((0, 0), text, font=font)
    text_width = bbox[2] - bbox[0]
    text_height = bbox[3] - bbox[1]
    text_x = (size - text_width) // 2
    text_y = (size - text_height) // 2

    draw.text((text_x, text_y), text, font=font, fill='#10B981')

    img.save(filename, 'PNG')
    print(f"Created {filename} ({size}x{size})")

create_apple_icon(180, "/home/dominik/VS Studio/Habla-2/public/apple-touch-icon.png")

print("All icons created successfully!")