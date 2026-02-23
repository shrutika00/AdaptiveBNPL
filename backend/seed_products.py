import os
import django

# Set up Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from store.models import Product

def seed_data():
    products = [
        # Fashion
        {
            "name": "Midnight Obsidian Hoodie",
            "price": 2499,
            "category": "Fashion",
            "risk_level": "Low",
            "description": "Ultra-heavyweight 450GSM cotton hoodie in a deep obsidian wash. Oversized boxy fit for the ultimate aesthetic silhouette.",
            "image_url": "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Ether Tee - Bone White",
            "price": 1299,
            "category": "Fashion",
            "risk_level": "Low",
            "description": "Minimalist drop-shoulder tee crafted from premium organic pima cotton. Featuring a subtle satin-stitch embroidery.",
            "image_url": "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Neural Network Cargoes",
            "price": 4500,
            "category": "Fashion",
            "risk_level": "Medium",
            "description": "Techwear-inspired multi-pocket cargoes with water-resistant finish and adjustable tactical straps.",
            "image_url": "https://images.unsplash.com/photo-1594932224828-b4b05a8329b3?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Oversized Flannel Grid",
            "price": 1899,
            "category": "Fashion",
            "risk_level": "Low",
            "description": "Soft brushed wool flannel in a monochromatic grid pattern. Perfect for layered winter aesthetics.",
            "image_url": "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Satin Cyber Bomber",
            "price": 7999,
            "category": "Fashion",
            "risk_level": "High",
            "description": "High-shine satin bomber with futuristic paneling and internal temperature-regulating lining.",
            "image_url": "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800"
        },

        # Footwear
        {
            "name": "Smart Pay Runners",
            "price": 8500,
            "category": "Footwear",
            "risk_level": "Medium",
            "description": "Lightweight knit sneakers with reactive foam cushioning and translucent structural overlays.",
            "image_url": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Void Walker Boots",
            "price": 12500,
            "category": "Footwear",
            "risk_level": "High",
            "description": "Premium full-grain leather boots with a chunky Vibram sole and quick-lace system for urban exploration.",
            "image_url": "https://images.unsplash.com/photo-1520639889313-7519bb9a6940?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Aura Canvas High-Tops",
            "price": 3200,
            "category": "Footwear",
            "risk_level": "Low",
            "description": "Classic high-top silhouette updated with a sustainable hemp canvas and recycled rubber sole.",
            "image_url": "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Circuit Mesh Runners",
            "price": 5400,
            "category": "Footwear",
            "risk_level": "Medium",
            "description": "Breathable technical mesh runners in a sleek neon-trimmed colorway. Engineered for performance.",
            "image_url": "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Cyber Suede Loafers",
            "price": 6800,
            "category": "Footwear",
            "risk_level": "Medium",
            "description": "Soft Italian suede loafers with a modern square toe and memory foam insole for all-day comfort.",
            "image_url": "https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&q=80&w=800"
        },

        # Stationery & Tech Setup
        {
            "name": "Zenith Mechanical Keyboard",
            "price": 14500,
            "category": "Stationery",
            "risk_level": "High",
            "description": "Gasket-mounted 65% keyboard with hot-swappable linear switches and a CNC-machined aluminum chassis.",
            "image_url": "https://images.unsplash.com/photo-1511467687858-23d96c32e4ae?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "The Archive Journal",
            "price": 950,
            "category": "Stationery",
            "risk_level": "Low",
            "description": "Vegan leather-bound journal with 120GSM dotted ivory paper. Designed for thinkers and creators.",
            "image_url": "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Prism Glass Desk Mat",
            "price": 2800,
            "category": "Stationery",
            "risk_level": "Low",
            "description": "Frosted tempered glass desk mat for precise mouse movements and a clean, minimalist setup.",
            "image_url": "https://images.unsplash.com/photo-1616627547584-bf28cee262db?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Neon Graphite Pencil Set",
            "price": 550,
            "category": "Stationery",
            "risk_level": "Low",
            "description": "Professional-grade graphite pencils with a unique neon grip. Set of 12 varying hardness levels.",
            "image_url": "https://images.unsplash.com/photo-1516962080544-eac4c0f99464?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Modular Vertical Shelf",
            "price": 3500,
            "category": "Stationery",
            "risk_level": "Medium",
            "description": "Minimalist steel shelf for organizing your workspace. Magnetic attachment points for custom modularity.",
            "image_url": "https://images.unsplash.com/photo-1594633312681-425c7b97bd1c?auto=format&fit=crop&q=80&w=800"
        },

        # Tech
        {
            "name": "Sonic Hub - Studio ANC",
            "price": 13999,
            "category": "Tech",
            "risk_level": "High",
            "description": "Studio-grade active noise canceling headphones with spatial audio tracking and 40-hour battery life.",
            "image_url": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Horizon Smartwatch G3",
            "price": 9999,
            "category": "Tech",
            "risk_level": "Medium",
            "description": "Minimalist AMOLED smartwatch with 24/7 bio-tracking and a bespoke titanium finish.",
            "image_url": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Quantum Charger Pad",
            "price": 2500,
            "category": "Tech",
            "risk_level": "Low",
            "description": "Ultra-thin 15W wireless charger with a brushed aluminum base and LED ambient ring.",
            "image_url": "https://images.unsplash.com/photo-1615526675159-e248c3021d3f?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Lens Pro - 4K Web Camera",
            "price": 6500,
            "category": "Tech",
            "risk_level": "Medium",
            "description": "High-fidelity 4k webcam with built-in ring light and dual beamforming microphones.",
            "image_url": "https://images.unsplash.com/photo-1587829741301-dc798b83dadc?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "FlowState Earbuds",
            "price": 4900,
            "category": "Tech",
            "risk_level": "Medium",
            "description": "Ergonomic true wireless earbuds with deep bass profiles and IPX7 water resistance.",
            "image_url": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&q=80&w=800"
        },
        {
            "name": "Titanium Phone stand",
            "price": 1800,
            "category": "Tech",
            "risk_level": "Low",
            "description": "Solid titanium alloy stand for smartphones and tablets. Foldable design with non-slip silicone pads.",
            "image_url": "https://images.unsplash.com/photo-1586941334998-6386cc462d7c?auto=format&fit=crop&q=80&w=800"
        }
    ]

    # Clear existing data
    # Product.objects.all().delete()
    
    count = 0
    for p_data in products:
        if not Product.objects.filter(name=p_data["name"]).exists():
            Product.objects.create(**p_data)
            count += 1
    
    print(f"Successfully seeded {count} new products into the database.")

if __name__ == "__main__":
    seed_data()
