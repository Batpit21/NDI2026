class Mascot {
    static messagedico = {
        "aide": "Je suis là pour t'aider !",
        "bienvenue": "Bienvenue sur le site !",
        "merci": "De rien !",
        "au revoir": "Au revoir !",
        "erreur": "Une erreur est survenue.",
        "chargement": "Chargement en cours...",
        "" : ""
    }
    mute = false;
    reduit = false;

    message = "bienvenue";
    timeout = 3000;


    messageClose() {
        this.timeout = 0;
        this.message = "";
    }

    messageOpen(message, timeout = 3000) {
        this.message = message;
        this.timeout = timeout;
    }

    muteMascot() {
        this.mute = !this.mute;
    }

    reduceMascot() {
        this.reduit = !this.reduit;
    }



}


window.addEventListener("museum:game:start", (event) => {
    event.countdownSeconds;
})

