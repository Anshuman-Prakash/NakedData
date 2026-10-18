import httpx
import asyncio

async def test_models():
    
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(url)
            print(f'Status: {resp.status_code}')
            if resp.status_code == 200:
                data = resp.json()
                models = data.get('models', [])
                print(f'Available models:')
                for m in models:
                    name = m.get('name').split('/')[-1]
                    print(f"  - {name}")
            else:
                print(f'Response: {resp.text}')
    except Exception as e:
        print(f'Error: {e}')

asyncio.run(test_models())
