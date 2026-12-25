# Comparison one-pager (draft)

| Question | Typical "it exported" claim | EdgeSutra AI |
|---|---|---|
| Did declared files agree? | Often assumed | Static check, labelled STATIC_MATCH |
| Did the file parse as ONNX metadata? | Sometimes | Bounded reader, no execution |
| Did it run on the device? | Often implied | Always NOT_RUN in this release |
| Was energy measured? | Rarely | NOT_MEASURED |

Measured: the rows EdgeSutra actually runs, plus the recorded proof (393 tests, 384 passed).

Not measured: competitor products were not benchmarked for this draft. No speed or accuracy number is claimed.

https://github.com/shahvatsalofficial/edgesutra-ai
