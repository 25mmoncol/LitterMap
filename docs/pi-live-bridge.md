# Raspberry Pi → LitterMap live metadata bridge (local demo only)

This optional development-mode integration sends **real model prediction metadata**
from a Raspberry Pi 5 to the laptop running LitterMap. It does not upload images,
infer GPS coordinates, create geographic litter observations, or prove that an
object is discarded trash.

**What this adds:** a new protected `POST /api/pi-detections` endpoint and a
refreshing panel on `/pi-demo`. The original indoor photo proof is retained.

## 1. Laptop: prepare LitterMap

Start in `C:\\Users\\m25ml\\Documents\\LitterMap` in **Windows PowerShell**.

1. Switch to the branch with this feature, or merge it into main after the tests pass.
2. Create a local `.env` (already in .gitignore) containing a random secret:
   `LITTERMAP_DEVICE_TOKEN=<your-own-long-random-token>`.
   You can generate a random 32-character token in PowerShell with
   `[guid]::NewGuid().ToString("N")`. Do not commit or share the token.
3. Run `npm run check` and `npm run test:unit`.
4. Start the server using `npm run dev -- --host 0.0.0.0`. This makes the
   *development* server reachable via the laptop's Tailscale address.
5. Visit `http://localhost:5173/pi-demo` and find "Latest Raspberry Pi detection report".

If Windows Firewall asks, restrict permission to a trusted network. Do not
expose this development server to the public internet.

## 2. Dell: copy the Pi script onto the device

In a separate **Windows PowerShell** tab, from the LitterMap project folder:

```powershell
scp .\scripts\pi\capture_send.py moncolmk@100.119.95.68:/home/moncolmk/capture_send.py
ssh moncolmk@100.119.95.68
```

The Tailscale addresses are from the example prototype setup and may change:
- Pi: `100.119.95.68`
- Laptop: `100.116.142.61`

The Pi needs: `python3-opencv`, `rpicam-still`, and
`~/littermap-detector/yolov4-tiny.weights`, `yolov4-tiny.cfg`, `coco.names`.
These were installed earlier in the LitterMap build session.

## 3. Raspberry Pi: send a fresh camera detection

Once SSH is connected to the Pi:

```bash
export LITTERMAP_INGEST_URL="http://100.116.142.61:5173/api/pi-detections"
read -rsp 'Device token (from Dell .env): ' LITTERMAP_DEVICE_TOKEN; echo
export LITTERMAP_DEVICE_TOKEN
python3 ~/capture_send.py
```

The Pi captures a **new image** with Camera Module 3, runs YOLOv4-Tiny with
OpenCV CPU inference, and writes local proof files:
- `~/littermap-detector/latest-camera.jpg`
- `~/littermap-detector/latest-annotated.jpg`
- `~/littermap-detector/latest-report.json`

It then sends **only metadata**: image dimensions, capture time, model name,
predicted classes, confidence and bounding boxes. The website panel refreshes
every four seconds; you should see the latest predictions there.

To analyze an existing image rather than the physical Pi camera, run:
```bash
python3 ~/capture_send.py --image ~/littermap-detector/dog.jpg
```
That result is explicitly marked as **file input** instead of a camera capture.

## Limitations and troubleshooting

- This is a local development demo. The most recent report lives in server memory
  and is cleared when the server restarts.
- The Pi and laptop must both be connected to Tailscale. If the POST times out,
  check Tailscale connectivity and the laptop firewall.
- A `401` response means the token is wrong; `503` means the laptop token
  is not configured, and `400` means the metadata shape failed validation.
- Zero detections is allowed. An incorrect `cup` classification must be
  reported as an **error**, not as confirmed detection of a bottle or litter.
- A class such as `bottle` is not automatically "litter". No GPS coordinates
  are sent, so this report never enters the Cincinnati simulated observation
  API or hotspot computations.
- If further development requires production use, implement durable storage,
  more robust authentication, a proper deployment, object tracking,
  independent litter verification and verified location data.
