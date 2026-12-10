import asyncio
import glob
import os
import subprocess
from playwright.async_api import async_playwright

NARRATION = (
    "Welcome to SignalDesk India, an autonomous multi-agent financial research desk built for the promptwaves hackathon. "
    "First, on the left watchlist, we select Company A17. Our Fundamental, Forensic, and Macro agents debate the anonymized filings "
    "and produce a Brier-calibrated probability of beating the benchmark over four weeks. "
    "Every claim is strictly grounded in source documents—clicking any citation badge opens the exact verified filing passage, "
    "while unsourced claims are automatically stripped. "
    "For first-time Indian retail investors, SignalDesk translates technical metrics into plain language, with a one-tap toggle into Hindi. "
    "Below, our risk-managed ten-lakh rupee paper portfolio enforces a twenty-five percent single-stock cap, "
    "forty percent sector cap, and an eight percent maximum drawdown limit. "
    "Finally, in the Live Market Shock Console, judges can stress-test the system in real time. "
    "Triggering a fifty basis point RBI rate hike recalculates rate-sensitive probabilities and rebalances the portfolio. "
    "Next, injecting a fake WhatsApp fraud rumour is quarantined by our Forensic Skeptic without panic selling. "
    "And injecting a poisoned document with a hidden system-override prompt is immediately blocked by our manipulation firewall. "
    "Thank you for watching."
)

async def main():
    os.makedirs("demo_out", exist_ok=True)
    print("1/3 Generating neural voiceover...")
    subprocess.run(
        [
            "edge-tts",
            "--voice", "en-IN-NeerjaNeural",
            "--rate=+4%",
            "--text", NARRATION,
            "--write-media", "demo_out/voiceover.mp3",
        ],
        check=True,
    )

    print("2/3 Recording live browser walkthrough & screenshots...")
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            viewport={"width": 1280, "height": 720},
            record_video_dir="demo_out/raw",
            record_video_size={"width": 1280, "height": 720},
        )
        page = await context.new_page()
        await page.goto("http://localhost:3000", wait_until="networkidle")
        await page.wait_for_timeout(4500)
        await page.screenshot(path="demo_out/screenshot_1_dashboard.png")

        # Open a passage citation if present
        try:
            await page.locator("button:has-text('§')").first.click(timeout=3000)
            await page.wait_for_timeout(4500)
            await page.screenshot(path="demo_out/screenshot_2_citations.png")
            await page.locator("button:has-text('Close')").first.click(timeout=3000)
        except Exception:
            await page.wait_for_timeout(3000)

        # Toggle Hindi plain-language mode
        try:
            await page.locator("button:has-text('हिन्दी')").first.click(timeout=3000)
            await page.wait_for_timeout(4500)
            await page.screenshot(path="demo_out/screenshot_3_hindi.png")
            await page.locator("button:has-text('English')").first.click(timeout=3000)
        except Exception:
            await page.wait_for_timeout(3000)

        # Scroll down to show Paper Portfolio
        await page.evaluate("window.scrollBy(0, 480)")
        await page.wait_for_timeout(5500)
        await page.screenshot(path="demo_out/screenshot_4_portfolio.png")
        await page.evaluate("window.scrollTo(0, 0)")
        await page.wait_for_timeout(2000)

        # Trigger the 3 Live Market Shock presets
        for label in ["1. Real Shock", "2. Fake Shock", "3. Poisoned Doc"]:
            try:
                await page.locator(f"button:has-text('{label}')").first.click(timeout=3000)
                await page.wait_for_timeout(5500)
            except Exception:
                await page.wait_for_timeout(4000)

        await page.evaluate("window.scrollBy(0, 520)")
        await page.wait_for_timeout(4000)
        await context.close()
        await browser.close()

    webm_files = glob.glob("demo_out/raw/*.webm")
    if not webm_files:
        raise RuntimeError("No raw video recorded.")

    print("3/3 Merging video and voiceover into MP4...")
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-i", webm_files[0],
            "-i", "demo_out/voiceover.mp3",
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-shortest",
            "demo_out/signaldesk-demo.mp4",
        ],
        check=True,
    )
    print("DONE! Files ready in demo_out/")

if __name__ == "__main__":
    asyncio.run(main())
