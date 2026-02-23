from django.core.management.base import BaseCommand

from store.models import Product


PRODUCTS = [
    {
        "name": "Apple iPhone 15 Pro",
        "price": 15000,
        "category": "Smartphones",
        "image_url": "https://images.pexels.com/photos/788946/pexels-photo-788946.jpeg",
        "description": "Flagship smartphone with A17 chip, Dynamic Island, and ProMotion display.",
    },
    {
        "name": "Apple MacBook Air M2",
        "price": 14900,
        "category": "Laptops",
        "image_url": "https://images.pexels.com/photos/18105/pexels-photo.jpg",
        "description": "Ultra‑light laptop with Apple Silicon, perfect for creators and professionals.",
    },
    {
        "name": "Sony WH-1000XM5 Headphones",
        "price": 12000,
        "category": "Audio",
        "image_url": "https://images.pexels.com/photos/159863/headphones-music-earphones-equipment-159863.jpeg",
        "description": "Industry‑leading noise cancelling wireless over‑ear headphones.",
    },
    {
        "name": "Samsung 55\" 4K QLED TV",
        "price": 14000,
        "category": "TV & Home",
        "image_url": "https://images.pexels.com/photos/1444416/pexels-photo-1444416.jpeg",
        "description": "Immersive 4K QLED panel with HDR10+ and smart apps.",
    },
    {
        "name": "Sony PlayStation 5",
        "price": 13500,
        "category": "Gaming",
        "image_url": "https://images.pexels.com/photos/1337247/pexels-photo-1337247.jpeg",
        "description": "Next‑gen gaming console with Ray Tracing and ultra‑fast SSD.",
    },
    {
        "name": "Xbox Series X",
        "price": 13200,
        "category": "Gaming",
        "image_url": "https://images.pexels.com/photos/845434/pexels-photo-845434.jpeg",
        "description": "Powerful 4K gaming console with Game Pass integration.",
    },
    {
        "name": "Apple Watch Series 9",
        "price": 9500,
        "category": "Wearables",
        "image_url": "https://images.pexels.com/photos/277394/pexels-photo-277394.jpeg",
        "description": "Advanced health tracking with ECG, SpO2 and always‑on display.",
    },
    {
        "name": "iPad Air (M1)",
        "price": 13000,
        "category": "Tablets",
        "image_url": "https://images.pexels.com/photos/1334597/pexels-photo-1334597.jpeg",
        "description": "Powerful tablet with M1 chip, perfect for work and play.",
    },
    {
        "name": "Dell XPS 13",
        "price": 14500,
        "category": "Laptops",
        "image_url": "https://images.pexels.com/photos/18105/pexels-photo.jpg",
        "description": "Premium ultrabook with InfinityEdge display and long battery life.",
    },
    {
        "name": "Bose QuietComfort Earbuds II",
        "price": 9000,
        "category": "Audio",
        "image_url": "https://images.pexels.com/photos/788946/pexels-photo-788946.jpeg",
        "description": "True wireless earbuds with adjustable noise cancellation.",
    },
    {
        "name": "LG 27\" 4K Monitor",
        "price": 11000,
        "category": "Monitors",
        "image_url": "https://images.pexels.com/photos/1779487/pexels-photo-1779487.jpeg",
        "description": "Color‑accurate 4K IPS display ideal for designers and developers.",
    },
    {
        "name": "Logitech MX Master 3S Mouse",
        "price": 6000,
        "category": "Accessories",
        "image_url": "https://images.pexels.com/photos/2047910/pexels-photo-2047910.jpeg",
        "description": "Ergonomic wireless mouse with MagSpeed scroll wheel.",
    },
    {
        "name": "Keychron K2 Mechanical Keyboard",
        "price": 8000,
        "category": "Accessories",
        "image_url": "https://images.pexels.com/photos/2115257/pexels-photo-2115257.jpeg",
        "description": "Compact mechanical keyboard with hot‑swappable switches.",
    },
    {
        "name": "Anker PowerCore 20,000mAh",
        "price": 2500,
        "category": "Power",
        "image_url": "https://images.pexels.com/photos/4246007/pexels-photo-4246007.jpeg",
        "description": "High‑capacity power bank with fast charging.",
    },
    {
        "name": "Amazon Kindle Paperwhite",
        "price": 10000,
        "category": "E‑readers",
        "image_url": "https://images.pexels.com/photos/76942/pexels-photo-76942.jpeg",
        "description": "Waterproof e‑reader with adjustable warm light.",
    },
]


class Command(BaseCommand):
    help = "Seed the database with demo products for the BNPL store"

    def handle(self, *args, **options):
        created = 0
        for item in PRODUCTS:
            obj, was_created = Product.objects.get_or_create(
                name=item["name"],
                defaults={
                    "price": item["price"],
                    "description": item["description"],
                    "image_url": item["image_url"],
                    "category": item["category"],
                },
            )
            if was_created:
                created += 1

        self.stdout.write(self.style.SUCCESS(f"Seeded {created} products."))

