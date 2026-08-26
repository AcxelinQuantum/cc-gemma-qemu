#!/usr/bin/env python3
import sys
from transformers import DistilBertTokenizer

tokenizer = DistilBertTokenizer.from_pretrained(
    "distilbert-base-uncased-finetuned-sst-2-english")

text = sys.argv[1] if len(sys.argv) > 1 else ""
inputs = tokenizer(text, return_tensors="np",
                   padding=True, truncation=True,
                   max_length=512)

# Output token IDs and attention mask as comma-separated numbers
ids = inputs["input_ids"][0].tolist()
mask = inputs["attention_mask"][0].tolist()

print(",".join(str(x) for x in ids))
print(",".join(str(x) for x in mask))
