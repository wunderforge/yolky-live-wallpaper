import java.awt.image.BufferedImage;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import javax.imageio.ImageIO;

/** Authoring tool. Coordinates are left/top inclusive, right/bottom exclusive. */
public final class MaskExpression {
    public static void main(String[] args) throws Exception {
        if (args.length < 8 || (args.length - 4) % 4 != 0) {
            throw new IllegalArgumentException("head.png edit.png new-patch.png feather left top right bottom [more boxes]");
        }
        BufferedImage base = ImageIO.read(Path.of(args[0]).toFile());
        BufferedImage edit = ImageIO.read(Path.of(args[1]).toFile());
        if (base == null || edit == null || base.getWidth() != edit.getWidth() || base.getHeight() != edit.getHeight()) {
            throw new IllegalArgumentException("Supply two readable images on the same canvas");
        }
        int feather = Integer.parseInt(args[3]);
        if (feather < 0) throw new IllegalArgumentException("Negative feather");
        int w = base.getWidth(), h = base.getHeight();
        BufferedImage patch = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        int visible = 0;
        for (int i = 4; i < args.length; i += 4) {
            int l = Integer.parseInt(args[i]), t = Integer.parseInt(args[i + 1]);
            int r = Integer.parseInt(args[i + 2]), b = Integer.parseInt(args[i + 3]);
            if (l < 0 || t < 0 || r > w || b > h || l >= r || t >= b) {
                throw new IllegalArgumentException("Mask rectangle outside canvas or empty");
            }
            for (int y = t; y < b; y++) {
                for (int x = l; x < r; x++) {
                    int pixel = edit.getRGB(x, y);
                    int distance = Math.min(Math.min(x - l, r - 1 - x), Math.min(y - t, b - 1 - y));
                    float weight = feather == 0 ? 1f : Math.min(1f, (float) distance / feather);
                    int alpha = Math.round(weight * Math.min(pixel >>> 24, base.getRGB(x, y) >>> 24));
                    int prior = patch.getRGB(x, y) >>> 24;
                    if (alpha <= prior) continue;
                    patch.setRGB(x, y, (alpha << 24) | (pixel & 0xffffff));
                    if (prior == 0) visible++;
                }
            }
        }
        if (visible == 0) throw new IllegalArgumentException("No visible pixels in mask");
        try (OutputStream output = Files.newOutputStream(Path.of(args[2]), StandardOpenOption.CREATE_NEW)) {
            ImageIO.write(patch, "png", output);
        }
        System.out.printf("Wrote %dx%d patch, %d visible pixels%n", w, h, visible);
    }
}
