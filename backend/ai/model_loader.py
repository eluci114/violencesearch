import torch
import torch.nn as nn
from torchvision.models.video import r3d_18
import os

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "weights", "best_r3d18_rwF2000.pth")

_model = None

def get_model():
    global _model

    if _model is None:
        model = r3d_18(weights=None)
        model.fc = nn.Linear(model.fc.in_features, 2)

        model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
        model = model.to(DEVICE)
        model.eval()

        _model = model

    return _model