package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.util.Identifier;

public class SaraEntityRenderer extends MobEntityRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier WHITE_TEX =
            new Identifier(YukiCompanionMod.MOD_ID, "textures/entity/yuki_white.png");

    public SaraEntityRenderer(EntityRendererFactory.Context context) {
        super(context, new YukiEntityModel(YukiRigData.loadSara(), 1), 0.36F);
        this.addFeature(new YukiFaceFeatureRenderer(this));
        this.addFeature(new YukiArmorFeatureRenderer(this));
        this.addFeature(new YukiHeldItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiInspectItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiSleepZFeatureRenderer(this));
    }

    @Override
    public Identifier getTexture(YukiEntity entity) {
        return WHITE_TEX;
    }
}
