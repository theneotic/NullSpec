# Importer notes

The importer is deliberately conservative because public dataset structures can change.

1. Run `IMPORT_MAX_RECORDS=100 npm run import:techapi`.
2. Inspect the resulting rows and `source_payload`.
3. Compare several records with the live source.
4. Improve `normalizeRecord()` for the current dataset shape.
5. Check slug collisions and variant representation.
6. Only then run a full import.

A manifest can contain index records rather than full phone objects. If so, extend the importer to fetch the record URLs discovered in the manifest. Do not mark imported data as verified simply because it came from a dataset.
