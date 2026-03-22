import sys, os, logging
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")

print("Building ChromaDB index...")
from rag.retriever import get_retriever

r = get_retriever()
if r and r._ready:
    count = r.collection.count() if r.collection else 0
    print(f"\n✅ Index ready: {count} docs indexed")
    results = r.search("tractor subsidy for small farmers", k=3)
    print("Sample search results:")
    for s in results:
        print(f"  [{s['score']:.3f}] {s['name']}")
else:
    print("\n❌ Retriever NOT ready")
